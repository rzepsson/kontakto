import { atLocalTime } from "./dates";
import { DEMO_USERS } from "./demo";
import type { LeadSource, LeadStatus } from "./leads";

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

/** Gotowe wiersze do tabeli `lead`. `ownerIds` mapuje e-mail handlowca na id jego konta. */
export function buildDemoLeads(ownerIds: Record<string, string>, now: Date) {
  return LEADS.map((demo, index) => {
    const createdAt = new Date(now.getTime() - demo.createdDaysAgo * 24 * 60 * 60 * 1000);
    return {
      name: demo.name,
      phone: `500 000 ${String(index + 1).padStart(3, "0")}`,
      email: index % 3 === 2 ? null : `${slug(demo.name)}@example.com`,
      city: demo.city,
      interest: demo.interest,
      status: demo.status,
      source: demo.source,
      ownerId: demo.owner ? ownerIds[OWNER_EMAIL[demo.owner]] : null,
      nextContactAt: demo.next ? atLocalTime(now, demo.next[0], demo.next[1]) : null,
      nextContactNote: demo.note ?? null,
      offerValue: demo.offerValue ?? null,
      // Leady z formularza mają zgodę RODO zaznaczoną przy wysyłce, pozostałe tylko część.
      consentAt: demo.source === "form" || index % 2 === 0 ? createdAt : null,
      createdAt,
    };
  });
}

/** „Anna Przykładowa” → „anna.przykladowa” (do fikcyjnych adresów e-mail). */
function slug(name: string) {
  return name
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, ".");
}
