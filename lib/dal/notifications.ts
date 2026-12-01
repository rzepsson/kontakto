import "server-only";

import { and, eq, isNull, sql, type SQL } from "drizzle-orm";
import { cache } from "react";
import { db } from "../db";
import { lead, notification, user } from "../db/schema";
import { atLocalTime, dayNumber, TIME_ZONE } from "../dates";
import { MORNING_TIME, type NotificationData, type NotificationType } from "../notifications";
import { getCurrentUser, type CurrentUser } from "./user";

// Powiadomienia w aplikacji.
//
// Zdarzenia (nowy lead z formularza, przypisanie) zapisują funkcje, które same zmieniają dane,
// w tej samej transakcji: notifyUser i notifyManagers niżej.
//
// Powiadomienia zależne od czasu nie mają crona. Darmowy Vercel Cron działa raz na dobę, a w aplikacji
// i tak widać je dopiero po wejściu, więc tworzymy je przy żądaniu: licznik w sidebarze najpierw
// „dogania” zaległe powiadomienia zalogowanej osoby (syncTimed), potem liczy nieprzeczytane.
// Unikalny dedupe_key sprawia, że każde powstaje raz, nawet przy równoległych żądaniach.

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Ile najwyżej powiadomień pokazuje ekran. Starsze i tak sprząta syncTimed po 90 dniach. */
export const NOTIFICATIONS_LIMIT = 100;

/** Zaległości starsze niż tydzień nie dostają już powiadomienia; czekają w widoku „Zaległe”. */
const OVERDUE_LOOKBACK_DAYS = 7;

export type NotificationItem = {
  id: string;
  type: NotificationType;
  leadId: string | null;
  data: NotificationData;
  readAt: Date | null;
  createdAt: Date;
};

type NewNotification = { userId: string; type: NotificationType; leadId?: string | null; data: NotificationData };

/** Powiadomienie dla jednej osoby, zapisywane razem ze zmianą, która je wywołała. */
export async function notifyUser(tx: Transaction, entry: NewNotification) {
  await tx.insert(notification).values({ ...entry, leadId: entry.leadId ?? null });
}

/** To samo powiadomienie dla każdego aktywnego szefa (np. nowy lead z formularza czeka na przypisanie). */
export async function notifyManagers(tx: Transaction, entry: Omit<NewNotification, "userId">) {
  const managers = await tx
    .select({ id: user.id })
    .from(user)
    .where(and(eq(user.role, "manager"), eq(user.active, true)));
  if (managers.length === 0) return;
  await tx
    .insert(notification)
    .values(managers.map(({ id }) => ({ userId: id, type: entry.type, leadId: entry.leadId ?? null, data: entry.data })));
}

/**
 * Lead z formularza dostał handlowca, więc powiadomienie „czeka na przypisanie” jest załatwione u wszystkich szefów.
 * Wołane w transakcji przypisania.
 */
export async function resolveFormLeadNotifications(tx: Transaction, leadId: string) {
  await tx
    .update(notification)
    .set({ readAt: sql`now()` })
    .where(and(eq(notification.leadId, leadId), eq(notification.type, "new_form_lead"), isNull(notification.readAt)));
}

/**
 * Liczba nieprzeczytanych powiadomień zalogowanej osoby, po dopisaniu tych, których chwila już minęła.
 * Jedno zapytanie przy każdym żądaniu (sidebar); `cache`, bo pyta o nie też ekran powiadomień.
 */
export const getUnreadNotificationCount = cache(async (): Promise<number> => {
  return syncTimedNotifications(await getCurrentUser(), new Date());
});

/**
 * Dopisuje powiadomienia czasowe, których chwila już minęła, i zwraca liczbę nieprzeczytanych.
 * `now` jest parametrem, żeby dało się sprawdzić zachowanie o różnych porach dnia.
 */
export async function syncTimedNotifications(currentUser: CurrentUser, now: Date): Promise<number> {
  const [row] = await db.execute<{ unread: string }>(syncTimed(currentUser, now));
  return Number(row.unread);
}

/** Ostatnie powiadomienia zalogowanej osoby, od najnowszych, i liczba nieprzeczytanych (do zakładki). */
export async function getNotifications({ unreadOnly }: { unreadOnly: boolean }) {
  // Najpierw synchronizacja, żeby lista i licznik pokazały to samo, niezależnie od kolejności renderowania.
  const unread = await getUnreadNotificationCount();
  const currentUser = await getCurrentUser();

  const items: NotificationItem[] = await db
    .select({
      id: notification.id,
      type: notification.type,
      leadId: notification.leadId,
      data: notification.data,
      readAt: notification.readAt,
      createdAt: notification.createdAt,
    })
    .from(notification)
    .where(and(eq(notification.userId, currentUser.id), visibleTo(currentUser), unreadOnly ? isNull(notification.readAt) : undefined))
    // NULLS LAST jak w indeksie notification_user_idx; samo `desc` oznacza NULLS FIRST i Postgres sortowałby wszystko.
    .orderBy(sql`${notification.createdAt} desc nulls last`, sql`${notification.id} desc nulls last`)
    .limit(NOTIFICATIONS_LIMIT);

  return { items, unread };
}

/** Oznacza powiadomienie jako przeczytane i zwraca je (do przekierowania). Cudze powiadomienie = null. */
export async function markNotificationRead(id: string): Promise<NotificationItem | null> {
  const currentUser = await getCurrentUser();
  const [row] = await db
    .update(notification)
    // coalesce: ponowne kliknięcie nie zmienia chwili pierwszego przeczytania.
    .set({ readAt: sql`coalesce(${notification.readAt}, now())` })
    .where(and(eq(notification.id, id), eq(notification.userId, currentUser.id)))
    .returning({
      id: notification.id,
      type: notification.type,
      leadId: notification.leadId,
      data: notification.data,
      readAt: notification.readAt,
      createdAt: notification.createdAt,
    });
  return row ?? null;
}

export async function markAllNotificationsRead() {
  const currentUser = await getCurrentUser();
  await db
    .update(notification)
    .set({ readAt: sql`now()` })
    .where(and(eq(notification.userId, currentUser.id), isNull(notification.readAt)));
}

// Handlowiec nie widzi powiadomień o leadach, które przeszły do kogoś innego (tak jak samych leadów).
// Podzapytanie skalarne, a nie złączenie ani EXISTS: Postgres sprawdza wtedy po kluczu tylko leady
// z czytanych powiadomień. Przy złączeniu i przy EXISTS potrafił najpierw zebrać wszystkie leady handlowca
// (EXPLAIN ANALYZE na 200 tys. leadów: 36 ms zamiast 0,8 ms). Ten sam warunek jest w liczniku w syncTimed.
function visibleTo(currentUser: CurrentUser): SQL | undefined {
  if (currentUser.role === "manager") return undefined;
  return sql`(${notification.leadId} is null or (select ${lead.ownerId} from ${lead} where ${lead.id} = ${notification.leadId}) = ${currentUser.id})`;
}

/**
 * Jedno zapytanie, które dopisuje brakujące powiadomienia czasowe i zwraca liczbę nieprzeczytanych:
 * - „Czas zadzwonić”: otwarte leady osoby z terminem dziś, który już minął,
 * - „Zaległy kontakt”: termin sprzed dzisiejszego dnia, ogłaszany następnego dnia o 8:00 (jak widok „Zaległe”),
 * - podsumowanie dnia: raz dziennie, od 8:00 (szef: cały zespół, handlowiec: swoje),
 * - sprzątanie powiadomień starszych niż 90 dni.
 * Wiersze dopisane w tym samym zapytaniu nie są jeszcze widoczne dla końcowego licznika, dlatego go dosumowujemy.
 */
function syncTimed(currentUser: CurrentUser, now: Date): SQL {
  const userId = currentUser.id;
  const isManager = currentUser.role === "manager";
  // Daty jako tekst z rzutowaniem: sterownik postgres.js w surowym SQL Drizzle nie przyjmuje obiektów Date.
  const at = (date: Date) => sql`${date.toISOString()}::timestamptz`;
  const morning = atLocalTime(now, 0, MORNING_TIME);
  const afterMorning = now >= morning;
  const startOfToday = at(atLocalTime(now, 0, "00:00"));
  const startOfTomorrow = at(atLocalTime(now, 1, "00:00"));
  // Przed 8:00 wczorajsze terminy jeszcze nie są ogłaszane jako zaległe, dopiero te sprzed wczoraj.
  const overdueBefore = afterMorning ? startOfToday : at(atLocalTime(now, -1, "00:00"));
  const overdueSince = at(atLocalTime(now, -OVERDUE_LOOKBACK_DAYS, "00:00"));
  const digestKey = `digest:${dayNumber(now)}`;

  const isOpen = sql`l.status not in ('won', 'lost')`;
  const contactData = sql`jsonb_build_object('leadName', l.name, 'at', l.next_contact_at, 'interest', l.interest, 'city', l.city)`;
  // Termin w kluczu: przełożony kontakt to nowe powiadomienie, a ten sam termin nigdy drugi raz.
  const termKey = (prefix: string) => sql`${prefix}::text || l.id || ':' || extract(epoch from l.next_contact_at)::bigint`;
  const digestScope = isManager ? sql`true` : sql`l.owner_id = ${userId}`;
  const fresh = isManager ? sql`l.owner_id is null` : sql`l.status = 'new'`;
  const digestMissing = sql`${afterMorning}::boolean and not exists (
    select 1 from notification where user_id = ${userId} and dedupe_key = ${digestKey}
  )`;

  return sql`
    with due as (
      insert into notification (user_id, type, lead_id, data, dedupe_key, created_at)
      select ${userId}, 'contact_due', l.id, ${contactData}, ${termKey("due:")}, l.next_contact_at
      from lead l
      where l.owner_id = ${userId} and ${isOpen}
        and l.next_contact_at >= ${startOfToday} and l.next_contact_at <= ${at(now)}
      on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing
      returning 1
    ),
    overdue as (
      insert into notification (user_id, type, lead_id, data, dedupe_key, created_at)
      select ${userId}, 'contact_overdue', l.id, ${contactData}, ${termKey("overdue:")},
        -- Następny dzień po terminie, 8:00 czasu polskiego (z uwzględnieniem zmiany czasu).
        (((l.next_contact_at at time zone ${TIME_ZONE})::date + 1) + ${MORNING_TIME}::time) at time zone ${TIME_ZONE}
      from lead l
      where l.owner_id = ${userId} and ${isOpen}
        and l.next_contact_at >= ${overdueSince} and l.next_contact_at < ${overdueBefore}
      on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing
      returning 1
    ),
    digest as (
      insert into notification (user_id, type, data, dedupe_key)
      select ${userId}, 'daily_digest',
        jsonb_build_object(
          'scope', ${isManager ? "team" : "own"}::text,
          'today', count(*) filter (where ${isOpen} and l.next_contact_at >= ${startOfToday} and l.next_contact_at < ${startOfTomorrow}),
          'overdue', count(*) filter (where ${isOpen} and l.next_contact_at < ${startOfToday}),
          'fresh', count(*) filter (where ${fresh})
        ),
        ${digestKey}
      from lead l
      -- Ten sam warunek w where i having: where pozwala pominąć przeglądanie leadów, gdy podsumowanie
      -- już jest, a having odrzuca wtedy pusty wiersz, który agregat bez group by i tak by zwrócił.
      where ${digestScope} and ${digestMissing}
      having ${digestMissing}
      on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing
      returning 1
    ),
    cleanup as (
      delete from notification where user_id = ${userId} and created_at < now() - interval '90 days'
    )
    select (
      select count(*) from notification n
      where n.user_id = ${userId} and n.read_at is null
        and (${isManager}::boolean or n.lead_id is null or (select l.owner_id from lead l where l.id = n.lead_id) = ${userId})
    ) + (select count(*) from due) + (select count(*) from overdue) + (select count(*) from digest) as unread
  `;
}
