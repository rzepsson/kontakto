import "server-only";

import { and, asc, desc, eq, isNull, or, sql } from "drizzle-orm";
import { db } from "../db";
import { lead, leadActivity, passwordReset, session, teamInvite, user } from "../db/schema";
import { isDemoLoginAccount } from "../demo";
import { inviteExpiresAt, memberChangeBlocked, PASSWORD_RESET_TTL_HOURS, type MemberChange, type TeamRole } from "../team";
import { newLinkToken } from "./link-token";
import { notifyUser } from "./notifications";
import { getCurrentUser, type CurrentUser } from "./user";

// Ekran „Zespół”: lista kont i zaproszeń, zapraszanie, role i dezaktywacja. Wszystko tylko dla szefa.
// Reguły „kogo można zmienić” są w lib/team.ts (memberChangeBlocked), wspólne z menu w interfejsie,
// a tutaj sprawdzamy je jeszcze raz na zablokowanych wierszach, w transakcji ze zmianą.

/** Błąd, którego treść można pokazać szefowi (np. „To jedyny aktywny szef zespołu”). */
export class TeamChangeError extends Error {}

export type TeamMember = {
  id: string;
  name: string;
  email: string;
  role: TeamRole;
  active: boolean;
  /** Otwarte leady (bez umów i utraconych), które ta osoba prowadzi. */
  openLeads: number;
  /** Późniejsze z: ostatnie logowanie, ostatni wpis w historii leadów. */
  lastActiveAt: Date | null;
  isSelf: boolean;
  /** Dlaczego nie można dezaktywować albo zmienić roli (null = można). Liczone tą samą funkcją co przy zapisie. */
  blocked: Record<MemberChange, string | null>;
};

export type PendingInvite = { id: string; name: string; email: string; role: TeamRole; expiresAt: Date };

export type TeamOverview = { members: TeamMember[]; invites: PendingInvite[]; totalOpenLeads: number };

/** Czy zalogowany użytkownik zarządza zespołem (do pokazania strony i pozycji w menu). */
export async function canManageTeam() {
  return (await getCurrentUser()).role === "manager";
}

async function assertManager(): Promise<CurrentUser> {
  const currentUser = await getCurrentUser();
  if (currentUser.role !== "manager") throw new TeamChangeError("Zespołem zarządza tylko szef.");
  return currentUser;
}

// Dosłownie, jak w lib/dal/dashboard.ts: tylko tak planer od razu widzi, że pasuje indeks częściowy lead_open_idx.
const openLead = sql`${lead.status} not in ('won', 'lost')`;

function isDemoProtected(email: string) {
  return process.env.DEMO_MODE === "true" && isDemoLoginAccount(email);
}

export async function getTeam(): Promise<TeamOverview> {
  const currentUser = await assertManager();

  // Ostatni wpis w historii osobno dla każdego konta: indeks lead_activity_actor_idx daje go od razu z końca
  // (przy 600 tys. wpisów ok. 1 ms, a jednym zbiorczym max() z grupowaniem ok. 70 ms).
  // "user"."id" zapisane wprost: przy zapytaniu z jednej tabeli Drizzle pomija nazwę tabeli w kolumnach,
  // a samo "id" w podzapytaniu wskazałoby na lead_activity.id.
  const lastActionAt = sql`(select max(${leadActivity.createdAt}) from ${leadActivity} where ${leadActivity.actorId} = ${sql.identifier("user")}.${sql.identifier("id")})`.mapWith(
    leadActivity.createdAt,
  );

  const [people, openCounts, invites] = await Promise.all([
    db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        active: user.active,
        lastLoginAt: user.lastLoginAt,
        lastActionAt,
      })
      .from(user)
      // Najpierw aktywni, w nich szefowie przed handlowcami (kolejność wartości w enumie).
      .orderBy(desc(user.active), asc(user.role), asc(user.name)),
    // Warunek brzmi jak w indeksie lead_open_idx, więc liczenie idzie po samym indeksie.
    db.select({ ownerId: lead.ownerId, count: sql<number>`count(*)::int` }).from(lead).where(openLead).groupBy(lead.ownerId),
    db
      .select({ id: teamInvite.id, name: teamInvite.name, email: teamInvite.email, role: teamInvite.role, expiresAt: teamInvite.expiresAt })
      .from(teamInvite)
      .where(isNull(teamInvite.acceptedAt))
      .orderBy(asc(teamInvite.createdAt)),
  ]);

  const openByOwner = new Map(openCounts.map((row) => [row.ownerId, row.count]));
  const activeManagers = people.filter((person) => person.active && person.role === "manager").length;

  const members = people.map(({ lastLoginAt, lastActionAt, ...person }): TeamMember => {
    const guard = {
      role: person.role,
      active: person.active,
      isSelf: person.id === currentUser.id,
      activeManagers,
      demoProtected: isDemoProtected(person.email),
    };
    return {
      ...person,
      openLeads: openByOwner.get(person.id) ?? 0,
      lastActiveAt: latest(lastLoginAt, lastActionAt),
      isSelf: guard.isSelf,
      blocked: {
        deactivate: memberChangeBlocked("deactivate", guard),
        change_role: memberChangeBlocked("change_role", guard),
        password_link: memberChangeBlocked("password_link", guard),
      },
    };
  });

  return { members, invites, totalOpenLeads: openCounts.reduce((sum, row) => sum + row.count, 0) };
}

function latest(a: Date | null, b: Date | null) {
  if (!a || !b) return a ?? b;
  return a > b ? a : b;
}

// --- Zaproszenia ---

export type NewInvite = { name: string; email: string; role: TeamRole };

/** Tworzy zaproszenie i zwraca token do linku. Token istnieje tylko w tej odpowiedzi, w bazie jest jego skrót. */
export async function createInvite(input: NewInvite): Promise<{ token: string }> {
  const currentUser = await assertManager();
  const email = input.email.toLowerCase();

  const [taken] = await db
    .select({ active: user.active })
    .from(user)
    .where(sql`lower(${user.email}) = ${email}`);
  if (taken) {
    throw new TeamChangeError(
      taken.active
        ? "Ta osoba ma już konto w zespole."
        : "Ta osoba ma nieaktywne konto. Aktywuj je ponownie z menu przy jej nazwisku.",
    );
  }

  const { token, tokenHash } = newLinkToken();
  try {
    await db.insert(teamInvite).values({
      name: input.name,
      email,
      role: input.role,
      tokenHash,
      invitedBy: currentUser.id,
      expiresAt: inviteExpiresAt(new Date()),
    });
  } catch (error) {
    // Oczekujące zaproszenie na ten adres już jest (unikalny indeks team_invite_pending_email_idx).
    if (isUniqueViolation(error)) {
      throw new TeamChangeError("Ta osoba ma już zaproszenie. Nowy link utworzysz z menu przy jej nazwisku.");
    }
    throw error;
  }
  return { token };
}

/** Nowy link do oczekującego zaproszenia, z nowym terminem. Poprzedni link przestaje działać. */
export async function renewInvite(id: string): Promise<{ token: string }> {
  await assertManager();
  const { token, tokenHash } = newLinkToken();
  const renewed = await db
    .update(teamInvite)
    .set({ tokenHash, expiresAt: inviteExpiresAt(new Date()) })
    .where(and(eq(teamInvite.id, id), isNull(teamInvite.acceptedAt)))
    .returning({ id: teamInvite.id });
  if (renewed.length === 0) throw new TeamChangeError("Tego zaproszenia już nie ma albo zostało wykorzystane.");
  return { token };
}

export async function cancelInvite(id: string) {
  await assertManager();
  // Wykorzystanych nie kasujemy: zostają jako ślad, kto kogo zaprosił.
  await db.delete(teamInvite).where(and(eq(teamInvite.id, id), isNull(teamInvite.acceptedAt)));
}

// --- Zmiany kont ---

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type LockedMember = { id: string; name: string; email: string; role: TeamRole; active: boolean };

/**
 * Otwiera transakcję i blokuje konto zmienianej osoby razem ze wszystkimi aktywnymi szefami, a potem
 * sprawdza regułę na tym zablokowanym stanie. Bez tego dwóch szefów mogłoby naraz odebrać sobie
 * nawzajem rolę i zespół zostałby bez szefa. Kolejność blokad po id, żeby dwie zmiany się nie zakleszczyły.
 */
async function withMemberForUpdate<T>(
  id: string,
  change: MemberChange | null,
  apply: (context: { tx: Transaction; currentUser: CurrentUser; member: LockedMember }) => Promise<T>,
): Promise<T> {
  const currentUser = await assertManager();

  return db.transaction(async (tx) => {
    const locked = await tx
      .select({ id: user.id, name: user.name, email: user.email, role: user.role, active: user.active })
      .from(user)
      .where(or(eq(user.id, id), and(eq(user.role, "manager"), eq(user.active, true))))
      .orderBy(asc(user.id))
      .for("update");

    const member = locked.find((row) => row.id === id);
    if (!member) throw new TeamChangeError("Nie ma takiego konta.");

    if (change) {
      const blocked = memberChangeBlocked(change, {
        role: member.role,
        active: member.active,
        isSelf: member.id === currentUser.id,
        activeManagers: locked.filter((row) => row.role === "manager" && row.active).length,
        demoProtected: isDemoProtected(member.email),
      });
      if (blocked) throw new TeamChangeError(blocked);
    }
    return apply({ tx, currentUser, member });
  });
}

/**
 * Dezaktywuje konto: nie zaloguje się już, a otwarte sesje znikają od razu. Jego otwarte leady przechodzą
 * do wskazanego handlowca albo do puli (`leadsTo` = null), każdy z wpisem w historii. Zamknięte zostają
 * przy nim, bo to jego wyniki. Zwraca liczbę przekazanych leadów.
 */
export async function deactivateMember(id: string, leadsTo: string | null): Promise<number> {
  if (leadsTo === id) throw new TeamChangeError("Wybierz innego handlowca albo pulę nieprzypisanych.");

  return withMemberForUpdate(id, "deactivate", async ({ tx, currentUser, member }) => {
    let newOwner: { id: string; name: string } | null = null;
    if (leadsTo) {
      // FOR SHARE: odbiorca nie może zostać zdezaktywowany w tej samej chwili, a przecież dostaje leady.
      [newOwner] = await tx
        .select({ id: user.id, name: user.name })
        .from(user)
        .where(and(eq(user.id, leadsTo), eq(user.role, "rep"), eq(user.active, true)))
        .for("share");
      if (!newOwner) throw new TeamChangeError("Leady można przekazać tylko aktywnemu handlowcowi.");
    }

    await tx.update(user).set({ active: false }).where(eq(user.id, member.id));
    // getCurrentUser i tak odrzuciłby nieaktywne konto, ale bez sesji nie zostaje nic do odrzucania.
    await tx.delete(session).where(eq(session.userId, member.id));

    const moved = await tx
      .update(lead)
      .set({ ownerId: newOwner?.id ?? null })
      .where(and(eq(lead.ownerId, member.id), openLead))
      .returning({ id: lead.id });

    if (moved.length > 0) {
      await tx.insert(leadActivity).values(
        moved.map(({ id: leadId }) => ({
          leadId,
          actorId: currentUser.id,
          type: "owner_changed" as const,
          data: { ownerName: newOwner?.name ?? null, deactivatedOwner: member.name },
        })),
      );
      // Jedno zbiorcze powiadomienie zamiast kilkudziesięciu, po jednym na lead.
      if (newOwner) {
        await notifyUser(tx, {
          userId: newOwner.id,
          type: "assigned",
          data: { count: moved.length, actorName: currentUser.name, previousOwner: member.name },
        });
      }
    }
    return moved.length;
  });
}

export async function reactivateMember(id: string) {
  await withMemberForUpdate(id, null, async ({ tx, member }) => {
    if (member.active) return;
    // Leady nie wracają same: w międzyczasie prowadzi je już ktoś inny.
    await tx.update(user).set({ active: true }).where(eq(user.id, member.id));
  });
}

export async function changeMemberRole(id: string, role: TeamRole) {
  await withMemberForUpdate(id, "change_role", async ({ tx, member }) => {
    if (member.role === role) return;
    // Awansowanemu handlowcowi leady zostają: jako szef i tak widzi wszystkie.
    await tx.update(user).set({ role }).where(eq(user.id, member.id));
  });
}

/**
 * Link do zmiany hasła dla istniejącego konta (zamiast „Nie pamiętam hasła” wysyłanego mailem).
 * Zastępuje poprzedni niewykorzystany link tej osoby. Zwraca token, w bazie zostaje jego skrót.
 */
export async function createPasswordLink(id: string): Promise<{ token: string }> {
  return withMemberForUpdate(id, "password_link", async ({ tx, currentUser, member }) => {
    const { token, tokenHash } = newLinkToken();
    // Konto jest zablokowane do końca transakcji, więc dwa kliknięcia naraz nie zderzą się na unikalnym indeksie.
    await tx.delete(passwordReset).where(and(eq(passwordReset.userId, member.id), isNull(passwordReset.usedAt)));
    await tx.insert(passwordReset).values({
      userId: member.id,
      tokenHash,
      createdBy: currentUser.id,
      expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_HOURS * 60 * 60 * 1000),
    });
    return { token };
  });
}

/** Sprawdza też `cause`, bo Drizzle opakowuje błąd postgres.js we własny. */
function isUniqueViolation(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  if ((error as { code?: string }).code === "23505") return true;
  return isUniqueViolation(error.cause);
}

