import { atLocalTime, TIME_ZONE } from "./dates";
import { DEMO_USERS } from "./demo";
import type { ActivityData, ActivityType, LeadSource, LeadStatus } from "./leads";
import type { NotificationData, NotificationType } from "./notifications";

// Fikcyjne leady do wersji demo. Terminy kontaktów są liczone względem chwili wgrania danych,
// więc po każdym resecie lista wygląda „na dziś”: kilka kontaktów na dziś, kilka zaległych itd.

type Owner = "adam" | "kasia" | "bartek" | null;

type DemoLead = {
  name: string;
  status: LeadStatus;
  owner: Owner;
  /** [przesunięcie w dniach, godzina] albo null, gdy termin nie jest ustawiony. */
  next: [number, string] | null;
  note?: string;
  interest: string;
  city: string;
  source: LeadSource;
  offerValue?: number;
  createdDaysAgo: number;
};

// Leady przypisujemy tylko handlowcom. Szef (pierwsze konto demo) nie prowadzi własnych.
const OWNER_EMAIL = {
  adam: DEMO_USERS[1].email,
  kasia: DEMO_USERS[2].email,
  bartek: DEMO_USERS[3].email,
};

const LEADS: DemoLead[] = [
  { name: "Jan Testowy", status: "new", owner: "adam", next: [0, "10:30"], note: "Pierwszy telefon, zapytać o rachunki za prąd.", interest: "Fotowoltaika", city: "Wrocław", source: "form", createdDaysAgo: 1 },
  { name: "Anna Przykładowa", status: "contact", owner: "kasia", next: [-1, "10:30"], note: "Zadzwonić i umówić audyt domu (pompa ciepła, budynek z 1998 r.).", interest: "Pompa ciepła", city: "Oleśnica", source: "form", createdDaysAgo: 4 },
  { name: "Piotr Próbny", status: "offer", owner: "adam", next: [3, "12:00"], note: "Dopytać o decyzję w sprawie oferty.", interest: "Fotowoltaika 8 kWp", city: "Legnica", source: "phone", offerValue: 32900, createdDaysAgo: 12 },
  { name: "Maria Demo", status: "contact", owner: "bartek", next: [0, "14:00"], interest: "Magazyn energii", city: "Świdnica", source: "import", createdDaysAgo: 6 },
  { name: "Tomasz Fikcyjny", status: "new", owner: null, next: null, interest: "Pompa ciepła", city: "Wałbrzych", source: "form", createdDaysAgo: 0 },
  { name: "Ewelina Testowa", status: "offer", owner: "kasia", next: [5, "11:00"], interest: "PV + magazyn", city: "Jelenia Góra", source: "referral", offerValue: 54500, createdDaysAgo: 15 },
  { name: "Krzysztof Przykład", status: "won", owner: "adam", next: null, interest: "Fotowoltaika", city: "Głogów", source: "form", offerValue: 27800, createdDaysAgo: 30 },
  { name: "Zofia Wzorcowa", status: "contact", owner: "bartek", next: [-3, "9:00"], note: "Oddzwonić, prosiła o kontakt po weekendzie.", interest: "Pompa ciepła", city: "Opole", source: "phone", createdDaysAgo: 9 },
  { name: "Michał Demo", status: "new", owner: "kasia", next: [0, "16:00"], interest: "Fotowoltaika", city: "Brzeg", source: "form", createdDaysAgo: 1 },
  { name: "Agnieszka Próbna", status: "lost", owner: "adam", next: null, interest: "Pompa ciepła", city: "Lubin", source: "import", createdDaysAgo: 21 },
  { name: "Paweł Testowy", status: "offer", owner: "bartek", next: [7, "10:00"], interest: "Magazyn energii", city: "Bolesławiec", source: "form", offerValue: 18900, createdDaysAgo: 11 },
  { name: "Natalia Przykładowa", status: "contact", owner: "kasia", next: [1, "9:00"], interest: "Fotowoltaika", city: "Kłodzko", source: "form", createdDaysAgo: 5 },
  { name: "Łukasz Fikcyjny", status: "new", owner: null, next: [0, "11:15"], note: "Wpadł przez formularz, chce rozmowy jeszcze dziś.", interest: "Pompa ciepła", city: "Oława", source: "form", createdDaysAgo: 0 },
  { name: "Barbara Demo", status: "won", owner: "adam", next: null, interest: "Fotowoltaika 6 kWp", city: "Trzebnica", source: "referral", offerValue: 24300, createdDaysAgo: 40 },
  { name: "Grzegorz Wzorcowy", status: "contact", owner: "adam", next: [2, "13:30"], interest: "PV + magazyn", city: "Polkowice", source: "phone", createdDaysAgo: 7 },
  { name: "Magdalena Testowa", status: "new", owner: "bartek", next: [1, "10:00"], interest: "Fotowoltaika", city: "Strzegom", source: "form", createdDaysAgo: 2 },
  { name: "Robert Próbny", status: "offer", owner: "kasia", next: [4, "15:00"], interest: "Pompa ciepła", city: "Oleśnica", source: "form", offerValue: 41200, createdDaysAgo: 14 },
  { name: "Joanna Fikcyjna", status: "new", owner: null, next: null, interest: "Magazyn energii", city: "Wrocław", source: "import", createdDaysAgo: 1 },
  { name: "Marek Przykład", status: "lost", owner: "bartek", next: null, interest: "Fotowoltaika", city: "Nysa", source: "phone", createdDaysAgo: 25 },
  { name: "Katarzyna Demo", status: "contact", owner: "adam", next: [6, "9:30"], interest: "Fotowoltaika 10 kWp", city: "Środa Śląska", source: "form", createdDaysAgo: 8 },
  { name: "Adrian Testowy", status: "new", owner: "kasia", next: null, interest: "Pompa ciepła", city: "Milicz", source: "form", createdDaysAgo: 3 },
  { name: "Dorota Wzorcowa", status: "offer", owner: "adam", next: [9, "11:00"], interest: "PV + magazyn", city: "Ząbkowice Śląskie", source: "referral", offerValue: 61800, createdDaysAgo: 18 },
  { name: "Sebastian Próbny", status: "won", owner: "kasia", next: null, interest: "Pompa ciepła", city: "Dzierżoniów", source: "form", offerValue: 38600, createdDaysAgo: 35 },
  { name: "Iwona Fikcyjna", status: "contact", owner: "bartek", next: [2, "16:30"], interest: "Fotowoltaika", city: "Bielawa", source: "import", createdDaysAgo: 6 },
];

// Notatki z rozmów do części leadów (od najstarszej). Reszta ma tylko zdarzenia.
const NOTES: Record<string, string[]> = {
  "Anna Przykładowa": [
    "Nie odebrała. Oddzwoni po 17:00. Pyta o dofinansowanie z programu Czyste Powietrze i o termin audytu.",
  ],
  "Piotr Próbny": [
    "Audyt dachu zrobiony, 8 kWp mieści się bez problemu, dach na południe.",
    "Oferta wysłana mailem. Porównuje z jedną konkurencyjną, decyzja w tym tygodniu.",
  ],
  "Maria Demo": ["Ma już fotowoltaikę od 2021 r., chce dołożyć magazyn energii ok. 10 kWh."],
  "Ewelina Testowa": ["Polecona przez sąsiada, który ma u nas instalację z zeszłego roku."],
  "Krzysztof Przykład": ["Umowa podpisana, montaż zaplanowany na przyszły miesiąc."],
  "Zofia Wzorcowa": ["Rozmowa krótka, była w pracy. Prosi o kontakt po weekendzie."],
  "Agnieszka Próbna": ["Rezygnuje, wybrała tańszą ofertę bez audytu."],
};

const HOUR_MS = 60 * 60 * 1000;

function nextContactFor(demo: DemoLead, now: Date) {
  return demo.next ? atLocalTime(now, demo.next[0], demo.next[1]) : null;
}

function createdAtFor(demo: DemoLead, now: Date) {
  // Nawet „dzisiejsze” leady powstały kilka godzin temu, a każdy co najmniej 3 godziny przed
  // terminem kontaktu, żeby cała historia zmieściła się przed „teraz” i przed tym terminem.
  const created = now.getTime() - demo.createdDaysAgo * 24 * HOUR_MS - 3 * HOUR_MS;
  const due = nextContactFor(demo, now)?.getTime() ?? Infinity;
  return new Date(Math.min(created, due - 3 * HOUR_MS));
}

/** Gotowe wiersze do tabeli `lead`. `ownerIds` mapuje e-mail handlowca na id jego konta. */
export function buildDemoLeads(ownerIds: Record<string, string>, now: Date) {
  return LEADS.map((demo, index) => {
    const createdAt = createdAtFor(demo, now);
    return {
      name: demo.name,
      phone: `500 000 ${String(index + 1).padStart(3, "0")}`,
      email: index % 3 === 2 ? null : `${slug(demo.name)}@example.com`,
      city: demo.city,
      interest: demo.interest,
      status: demo.status,
      source: demo.source,
      ownerId: demo.owner ? ownerIds[OWNER_EMAIL[demo.owner]] : null,
      nextContactAt: nextContactFor(demo, now),
      nextContactNote: demo.note ?? null,
      offerValue: demo.offerValue ?? null,
      // Leady z formularza mają zgodę RODO zaznaczoną przy wysyłce, pozostałe tylko część.
      consentAt: demo.source === "form" || index % 2 === 0 ? createdAt : null,
      createdAt,
    };
  });
}

type ActivityRow = {
  leadId: string;
  actorId: string | null;
  type: ActivityType;
  body: string | null;
  data: ActivityData | null;
  createdAt: Date;
};

/**
 * Historia do leadów demo, już wgranych do bazy (potrzebne są ich id).
 * Zdarzenia rozkładamy w czasie od utworzenia leada do „teraz”, w kolejności, w jakiej działoby się to naprawdę.
 */
export function buildDemoActivity(
  leads: { id: string; name: string }[],
  userIds: Record<string, string>,
  now: Date,
): ActivityRow[] {
  const managerId = userIds[DEMO_USERS[0].email];
  const rows: ActivityRow[] = [];

  for (const { id: leadId, name } of leads) {
    const demo = LEADS.find((item) => item.name === name);
    if (!demo) continue;

    const createdAt = createdAtFor(demo, now);
    const due = nextContactFor(demo, now);
    const ownerId = demo.owner ? userIds[OWNER_EMAIL[demo.owner]] : null;
    const ownerName = demo.owner ? DEMO_USERS.find((user) => user.email === OWNER_EMAIL[demo.owner!])!.name : null;

    // Najpierw sama lista zdarzeń, czasy dopiero potem. Lead z formularza „zakłada się sam”, resztę wpisuje szef.
    const events: Omit<ActivityRow, "leadId" | "createdAt">[] = [];
    if (ownerName) events.push({ actorId: managerId, type: "owner_changed", body: null, data: { ownerName } });
    for (const [from, to] of statusPath(demo.status)) {
      events.push({ actorId: ownerId, type: "status_changed", body: null, data: { from, to } });
    }
    if (due) events.push({ actorId: ownerId ?? managerId, type: "next_contact_set", body: null, data: { at: due.toISOString() } });
    for (const body of NOTES[name] ?? []) events.push({ actorId: ownerId, type: "note", body, data: null });

    rows.push({
      leadId,
      actorId: demo.source === "form" ? null : managerId,
      type: "created",
      body: null,
      data: { source: demo.source, consent: demo.source === "form" || LEADS.indexOf(demo) % 2 === 0 },
      createdAt,
    });

    // Zdarzenia do ustawienia terminu włącznie muszą zmieścić się przed tym terminem (jeśli już minął),
    // notatki po nim tylko przed „teraz”.
    const setIndex = events.findIndex((event) => event.type === "next_contact_set");
    const beforeDue = setIndex === -1 ? events.length : setIndex + 1;
    const dueLimit = new Date(Math.min(now.getTime(), due?.getTime() ?? Infinity) - 30 * 60 * 1000);
    const times = [
      ...spreadInTime(createdAt, dueLimit, beforeDue),
      ...spreadInTime(dueLimit, new Date(now.getTime() - 5 * 60 * 1000), events.length - beforeDue),
    ];
    events.forEach((event, index) => rows.push({ ...event, leadId, createdAt: times[index] }));
  }

  return rows;
}

type NotificationRow = {
  userId: string;
  type: NotificationType;
  leadId: string;
  data: NotificationData;
  readAt: Date | null;
  createdAt: Date;
};

/** Z ilu ostatnich dni historia demo dostaje powiadomienia. Starsze zdarzenia i tak nikogo by już nie zajmowały. */
const NOTIFICATION_DAYS = 7;

/**
 * Powiadomienia o zdarzeniach z historii demo: szef dostaje nowe leady z formularza, handlowcy przypisania.
 * Czasy i autorzy biorą się z tej samej historii, więc powiadomienie zgadza się z kartą leada.
 * Nieprzeczytane jest to, co z ostatniej doby i jeszcze aktualne (np. lead z formularza nadal w puli).
 * Powiadomienia o terminach i podsumowanie dnia powstają same przy wejściu do aplikacji (lib/dal/notifications.ts).
 */
export function buildDemoNotifications(
  leads: { id: string; name: string }[],
  activity: Pick<ActivityRow, "leadId" | "type" | "data" | "createdAt">[],
  userIds: Record<string, string>,
  now: Date,
): NotificationRow[] {
  const managerId = userIds[DEMO_USERS[0].email];
  const managerName = DEMO_USERS[0].name;
  const since = now.getTime() - NOTIFICATION_DAYS * 24 * HOUR_MS;
  const fresh = (at: Date) => now.getTime() - at.getTime() < 24 * HOUR_MS;
  const rows: NotificationRow[] = [];

  for (const { id: leadId, name } of leads) {
    const demo = LEADS.find((item) => item.name === name);
    if (!demo) continue;
    const own = activity.filter((entry) => entry.leadId === leadId);

    const created = own.find((entry) => entry.type === "created");
    if (demo.source === "form" && created && created.createdAt.getTime() >= since) {
      rows.push({
        userId: managerId,
        type: "new_form_lead",
        leadId,
        data: { leadName: name, interest: demo.interest, city: demo.city },
        readAt: demo.owner === null && fresh(created.createdAt) ? null : created.createdAt,
        createdAt: created.createdAt,
      });
    }

    const assigned = own.find((entry) => entry.type === "owner_changed");
    if (demo.owner && assigned && assigned.createdAt.getTime() >= since) {
      rows.push({
        userId: userIds[OWNER_EMAIL[demo.owner]],
        type: "assigned",
        leadId,
        data: { leadName: name, interest: demo.interest, actorName: managerName },
        readAt: fresh(assigned.createdAt) ? null : assigned.createdAt,
        createdAt: assigned.createdAt,
      });
    }
  }

  return rows;
}

/**
 * `count` chwil równo rozłożonych między `from` a `to` (bez samego `from`), przesuniętych
 * w godziny pracy (8–18), jeśli to możliwe bez psucia kolejności. Ludzie nie dzwonią do klientów o 3 w nocy.
 */
const hourFormat = new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, hour: "numeric", hourCycle: "h23" });

function spreadInTime(from: Date, to: Date, count: number): Date[] {
  const times: Date[] = [];
  let last = from.getTime();
  for (let i = 1; i <= count; i++) {
    const even = from.getTime() + ((to.getTime() - from.getTime()) * i) / (count + 1);
    const hour = Number(hourFormat.format(even));
    const shift = hour < 8 ? (8 - hour) * HOUR_MS : hour >= 18 ? -(hour - 17) * HOUR_MS : 0;
    const shifted = even + shift;
    const time = shifted > last && shifted < to.getTime() ? shifted : Math.max(even, last + 60 * 1000);
    times.push(new Date(time));
    last = time;
  }
  return times;
}

/** Kolejne zmiany statusu, którymi lead doszedł do obecnego, np. offer → [[new, contact], [contact, offer]]. */
function statusPath(status: LeadStatus): [LeadStatus, LeadStatus][] {
  switch (status) {
    case "new":
      return [];
    case "contact":
      return [["new", "contact"]];
    case "offer":
      return [["new", "contact"], ["contact", "offer"]];
    case "won":
      return [["new", "contact"], ["contact", "offer"], ["offer", "won"]];
    case "lost":
      return [["new", "contact"], ["contact", "lost"]];
  }
}

/** „Anna Przykładowa” → „anna.przykladowa” (do fikcyjnych adresów e-mail). */
function slug(name: string) {
  return name
    .toLowerCase()
    .replace(/ł/g, "l")
    // NFD rozbija „ó” na „o” + znak akcentu, a ten zakres usuwa same akcenty.
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, ".");
}
