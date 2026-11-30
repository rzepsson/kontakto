import { z } from "zod";
import { INTERESTS, phoneKey, STATUS_LABEL, type LeadStatus } from "@/lib/leads";
import { leadFields } from "../_new-lead/validation";

// Import z Excela: dopasowanie kolumn z pliku do pól leada i sprawdzenie wierszy.
// Bez importów serwerowych, bo tego samego kodu używa podgląd w przeglądarce (liczy się od razu
// przy zmianie kolumny) i akcja importu, która przed zapisem sprawdza wszystko jeszcze raz.

/** Limity importu. Rozmiar pliku ma zapas względem limitu akcji serwerowych w next.config.ts. */
export const IMPORT_LIMITS = {
  maxFileBytes: 2 * 1024 * 1024,
  maxRows: 1000,
  maxColumns: 50,
} as const;

export const IMPORT_FIELDS = ["name", "phone", "email", "city", "interest", "status", "note"] as const;
export type ImportField = (typeof IMPORT_FIELDS)[number];

/** Pole w Kontakto dla każdej kolumny pliku, po kolei. `null` = kolumna pominięta. */
export type ColumnMapping = (ImportField | null)[];

export const FIELD_LABEL: Record<ImportField, string> = {
  name: "Imię i nazwisko",
  phone: "Telefon",
  email: "E-mail",
  city: "Miejscowość",
  interest: "Zainteresowanie",
  status: "Status",
  note: "Pierwsza notatka",
};

/** Bez tych kolumn nie da się założyć leada (te same pola są wymagane w formularzu). */
export const REQUIRED_FIELDS = ["name", "phone"] as const satisfies readonly ImportField[];

/** Wiersz z pliku: numer jak w Excelu (nagłówek to zwykle wiersz 1) i komórki jako tekst. */
export type SheetRow = { number: number; cells: string[] };

/** Lead z jednego wiersza, już po sprawdzeniu i ujednoliceniu wartości. */
export type ImportedLead = {
  name: string;
  phone: string;
  email?: string;
  city?: string;
  interest?: string;
  status: LeadStatus;
  note?: string;
};

export type RowError = { row: number; field: ImportField; message: string };

export type ValidRow = { row: number; key: string; lead: ImportedLead };

/**
 * Tekst do porównań: małe litery, bez polskich znaków i interpunkcji.
 * „E-mail”, „email” i „ E MAIL ” dają to samo, „Miejscowość” to „miejscowosc”.
 */
export function normalize(text: string) {
  return text
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// Nagłówki, jakie spotyka się w arkuszach z leadami. Porównujemy po normalize(), więc bez ogonków i kropek.
const HEADER_ALIASES: Record<ImportField, string[]> = {
  name: ["imie i nazwisko", "imie nazwisko", "nazwisko i imie", "nazwisko", "klient", "nazwa klienta", "name", "full name"],
  phone: ["telefon", "tel", "nr telefonu", "numer telefonu", "nr tel", "komorka", "telefon komorkowy", "phone", "gsm"],
  email: ["email", "e mail", "mail", "adres email", "adres e mail"],
  city: ["miejscowosc", "miasto", "city", "lokalizacja"],
  interest: ["zainteresowanie", "czego dotyczy", "produkt", "temat", "interest"],
  status: ["status", "etap"],
  note: ["uwagi", "notatka", "notatki", "komentarz", "opis", "notes"],
};

/** Mapowanie zgadnięte po nagłówkach. Każde pole najwyżej raz: przy powtórce wygrywa kolumna bardziej z lewej. */
export function suggestMapping(headers: string[]): ColumnMapping {
  const used = new Set<ImportField>();
  return headers.map((header) => {
    const normalized = normalize(header);
    const field = IMPORT_FIELDS.find((candidate) => !used.has(candidate) && HEADER_ALIASES[candidate].includes(normalized));
    if (!field) return null;
    used.add(field);
    return field;
  });
}

/** Litera kolumny jak w Excelu: 0 → A, 25 → Z, 26 → AA. */
export function columnLetter(index: number): string {
  let letter = "";
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    letter = String.fromCharCode(65 + ((n - 1) % 26)) + letter;
  }
  return letter;
}

/** Nazwa kolumny do wyświetlenia. Pusty nagłówek zastępujemy literą, jak „Kolumna H”. */
export function columnTitle(headers: string[], index: number) {
  return headers[index]?.trim() || `Kolumna ${columnLetter(index)}`;
}

/** Co jest nie tak z samym mapowaniem (zanim w ogóle patrzymy na wiersze). `null` = można iść dalej. */
export function mappingProblem(mapping: ColumnMapping): string | null {
  const missing = REQUIRED_FIELDS.filter((field) => !mapping.includes(field));
  if (missing.length === 0) return null;
  return `Wskaż kolumnę z polem ${missing.map((field) => `„${FIELD_LABEL[field]}”`).join(" i ")}.`;
}

/** Ten sam kształt sprawdza akcja serwerowa: mapowanie przychodzi z przeglądarki, więc mu nie ufamy. */
export const columnMappingSchema = z
  .array(z.enum(IMPORT_FIELDS).nullable())
  .max(IMPORT_LIMITS.maxColumns)
  .refine((mapping) => {
    const fields = mapping.filter((field) => field !== null);
    return new Set(fields).size === fields.length;
  }, "Każde pole można wskazać tylko raz.");

// --- Wartości ---

// Statusy z cudzych arkuszy. Pusty status to nowy lead.
const STATUS_ALIASES: Record<LeadStatus, string[]> = {
  new: ["nowy", "nowa", "new", "do kontaktu"],
  contact: ["kontakt", "w kontakcie", "w trakcie", "rozmowa", "spotkanie", "umowione spotkanie", "contact"],
  offer: ["oferta", "oferta wyslana", "wyslana oferta", "offer"],
  won: ["umowa", "umowa podpisana", "podpisana umowa", "wygrany", "sprzedaz", "won"],
  lost: ["utracony", "utracona", "przegrany", "rezygnacja", "odrzucony", "lost"],
};

/** Status z komórki. `undefined` = wartość, której nie umiemy dopasować. */
export function parseStatus(raw: string): LeadStatus | undefined {
  const normalized = normalize(raw);
  if (!normalized) return "new";
  return (Object.keys(STATUS_ALIASES) as LeadStatus[]).find((status) => STATUS_ALIASES[status].includes(normalized));
}

type Interest = (typeof INTERESTS)[number];

const INTEREST_ALIASES: Record<Interest, string[]> = {
  Fotowoltaika: ["fotowoltaika", "pv", "panele", "panele fotowoltaiczne", "instalacja pv"],
  "Pompa ciepła": ["pompa ciepla", "pompa", "pc"],
  "Magazyn energii": ["magazyn energii", "magazyn", "bateria"],
  "PV + magazyn": ["pv magazyn", "pv i magazyn", "pv z magazynem", "fotowoltaika magazyn", "fotowoltaika i magazyn"],
};

/**
 * Zainteresowanie: znane skróty („PV”, „pompa”) zamieniamy na nazwy z listy w formularzu, żeby filtr
 * na pipeline je łapał. Resztę zostawiamy jak w pliku, bo w bazie to zwykły tekst (np. „Fotowoltaika 8 kWp”).
 */
export function normalizeInterest(raw: string): string | undefined {
  const text = raw.trim();
  if (!text) return undefined;
  const normalized = normalize(text);
  return INTERESTS.find((interest) => INTEREST_ALIASES[interest].includes(normalized)) ?? text;
}

/** Ile różnych wartości z kolumny statusu udało się dopasować (do podpowiedzi przy mapowaniu). */
export function matchedStatusValues(rows: SheetRow[], column: number) {
  const values = new Set(rows.map((row) => normalize(row.cells[column] ?? "")).filter(Boolean));
  return [...values].filter((value) => parseStatus(value) !== undefined).length;
}

// --- Wiersze ---

const interestSchema = z.string().max(100, "Najwyżej 100 znaków.");

/** Sprawdza jeden wiersz tymi samymi regułami co formularz „Nowy lead”. */
export function validateRow(
  row: SheetRow,
  mapping: ColumnMapping,
): { lead: ImportedLead; errors?: never } | { lead?: never; errors: RowError[] } {
  const value = (field: ImportField) => {
    const column = mapping.indexOf(field);
    return column === -1 ? "" : (row.cells[column] ?? "");
  };
  const errors: RowError[] = [];
  const check = <T>(field: ImportField, schema: z.ZodType<T, string>, raw = value(field)): T | undefined => {
    const result = schema.safeParse(raw);
    if (result.success) return result.data;
    errors.push({ row: row.number, field, message: result.error.issues[0].message });
    return undefined;
  };

  const name = check("name", leadFields.name);
  const phone = check("phone", leadFields.phone);
  const email = check("email", leadFields.email);
  const city = check("city", leadFields.city);
  const note = check("note", leadFields.note);
  const interest = normalizeInterest(value("interest"));
  if (interest) check("interest", interestSchema, interest);

  const status = parseStatus(value("status"));
  if (!status) {
    errors.push({
      row: row.number,
      field: "status",
      message: `Nieznany status „${value("status").trim().slice(0, 40)}”. Dozwolone: ${Object.values(STATUS_LABEL).join(", ")}.`,
    });
  }

  if (errors.length > 0 || !name || !phone || !status) return { errors };
  return { lead: { name, phone, email, city, interest, status, note } };
}

/** Wszystkie wiersze naraz: poprawne z kluczem telefonu (do szukania duplikatów) i lista błędów. */
export function validateRows(rows: SheetRow[], mapping: ColumnMapping) {
  const valid: ValidRow[] = [];
  const errors: RowError[] = [];
  let invalidRows = 0;

  for (const row of rows) {
    const result = validateRow(row, mapping);
    if (result.errors) {
      invalidRows++;
      errors.push(...result.errors);
    } else {
      valid.push({ row: row.number, key: phoneKey(result.lead.phone), lead: result.lead });
    }
  }
  return { valid, errors, invalidRows };
}

/**
 * Powtórki telefonu w samym pliku: numer wiersza → wiersz, w którym ten numer pojawił się pierwszy raz.
 * Pierwsze wystąpienie nie jest duplikatem (chyba że numer jest już w CRM, to sprawdza baza).
 */
export function findFileDuplicates(valid: ValidRow[]): Map<number, number> {
  const firstRow = new Map<string, number>();
  const duplicates = new Map<number, number>();
  for (const { row, key } of valid) {
    const first = firstRow.get(key);
    if (first === undefined) firstRow.set(key, row);
    else duplicates.set(row, first);
  }
  return duplicates;
}

/**
 * Wiersze, które faktycznie trafią do CRM: poprawne, a duplikaty (w bazie albo w pliku)
 * tylko wtedy, gdy szef zaznaczył „Dodaj mimo to”.
 */
export function rowsToImport(valid: ValidRow[], existingKeys: ReadonlySet<string>, addAnyway: ReadonlySet<number>) {
  const fileDuplicates = findFileDuplicates(valid);
  return valid.filter(
    ({ row, key }) => addAnyway.has(row) || (!existingKeys.has(key) && !fileDuplicates.has(row)),
  );
}

/** Podsumowanie błędów do paska pod tabelą, np. „telefon (3), e-mail (1)”. Najczęstsze najpierw. */
export function describeErrors(errors: RowError[]) {
  const counts = new Map<ImportField, number>();
  for (const { field } of errors) counts.set(field, (counts.get(field) ?? 0) + 1);
  return [...counts]
    .sort((a, b) => b[1] - a[1])
    .map(([field, count]) => `${FIELD_LABEL[field].toLowerCase()} (${count})`)
    .join(", ");
}
