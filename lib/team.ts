import { daysFrom, formatDate, formatRelativeDateTime } from "./dates";

// Reguły ekranu „Zespół”, wspólne dla serwera i interfejsu. Te same funkcje decydują, które pozycje
// menu są aktywne, i blokują zmianę w lib/dal/team.ts, więc przycisk i serwer nie mogą się rozjechać.
// Bez importów serwerowych, bo korzystają z tego komponenty klienckie.

export type TeamRole = "manager" | "rep";

export const ROLE_LABEL: Record<TeamRole, string> = { manager: "Szef", rep: "Handlowiec" };

/** Opisy ról w polu wyboru przy zaproszeniu (Figma: D09). */
export const ROLE_OPTION_LABEL: Record<TeamRole, string> = {
  rep: "Handlowiec: widzi tylko swoje leady",
  manager: "Szef: widzi wszystkie leady",
};

/** Jak długo działa link z zaproszenia. Tę liczbę widać też w oknie zaproszenia. */
export const INVITE_TTL_HOURS = 72;

/** Link do zmiany hasła działa krócej niż zaproszenie, bo otwiera istniejące konto z dostępem do klientów. */
export const PASSWORD_RESET_TTL_HOURS = 24;

const HOUR_MS = 60 * 60 * 1000;

export function inviteExpiresAt(now: Date): Date {
  return new Date(now.getTime() + INVITE_TTL_HOURS * HOUR_MS);
}

/** Ile jeszcze ważny jest link: „link ważny jeszcze 48 h”, „… 20 min” albo „link wygasł”. */
export function describeInviteExpiry(expiresAt: Date, now: Date): { expired: boolean; label: string } {
  const left = expiresAt.getTime() - now.getTime();
  if (left <= 0) return { expired: true, label: "link wygasł" };
  // Do najbliższej godziny: świeże zaproszenie ma pokazywać „72 h”, tak jak obiecuje okno zaproszenia.
  // Pomyłka to najwyżej pół godziny, a ostatnią godzinę i tak liczymy dokładnie, w minutach.
  if (left >= HOUR_MS) return { expired: false, label: `link ważny jeszcze ${Math.round(left / HOUR_MS)} h` };
  return { expired: false, label: `link ważny jeszcze ${Math.max(1, Math.floor(left / 60_000))} min` };
}

/**
 * Kolumna „Ostatnio aktywny”: „teraz” dla siebie, „dziś, 9:12” i „wczoraj, 17:30” dla świeżych dat,
 * starsze samą datą, bo godzina sprzed tygodnia nic już nie mówi.
 */
export function formatLastActive(at: Date | null, now: Date, { isSelf = false } = {}): string {
  if (isSelf) return "teraz";
  if (!at) return "—";
  return daysFrom(now, at) >= -1 ? formatRelativeDateTime(at, now) : formatDate(at);
}

export type MemberChange = "deactivate" | "change_role" | "password_link";

export type MemberGuardInput = {
  role: TeamRole;
  active: boolean;
  /** Czy to konto zalogowanego szefa. */
  isSelf: boolean;
  /** Aktywni szefowie w zespole (z tą osobą, jeśli sama jest aktywnym szefem). */
  activeManagers: number;
  /** Konto, na które logują przyciski demo. W trybie demo zostaje bez zmian, żeby demo działało każdemu. */
  demoProtected: boolean;
};

// Jeden tekst dla wszystkich zmian, bo menu pokazuje powody pod listą i powtórka byłaby szumem.
const DEMO_PROTECTED = "Tym kontem loguje się wersja demo, więc zostaje bez zmian.";

/** Dlaczego tej zmiany nie można zrobić, albo null, gdy można. Tekst trafia wprost do interfejsu. */
export function memberChangeBlocked(change: MemberChange, member: MemberGuardInput): string | null {
  if (change === "password_link") {
    // Sobie też można: to jedyny sposób na zmianę hasła, a zalogowany szef i tak ma dostęp do konta.
    if (member.demoProtected) return DEMO_PROTECTED;
    if (!member.active) return "Nieaktywne konto i tak się nie zaloguje. Najpierw aktywuj je ponownie.";
    return null;
  }
  if (member.isSelf) {
    return change === "deactivate" ? "Nie możesz dezaktywować własnego konta." : "Nie możesz zmienić własnej roli.";
  }
  if (member.demoProtected) return DEMO_PROTECTED;
  if (change === "deactivate" && !member.active) return "To konto jest już nieaktywne.";
  // Bez aktywnego szefa nikt nie mógłby już przypisywać leadów ani zarządzać zespołem.
  if (member.role === "manager" && member.active && member.activeManagers <= 1) return "To jedyny aktywny szef zespołu.";
  return null;
}
