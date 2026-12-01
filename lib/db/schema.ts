import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { ACTIVITY_TYPES, LEAD_SOURCES, LEAD_STATUSES, type ActivityData } from "../leads";
import { NOTIFICATION_TYPES, type NotificationData } from "../notifications";

// Role w Kontakto: szef widzi wszystkie leady, handlowiec tylko swoje.
export const userRole = pgEnum("user_role", ["manager", "rep"]);

// Tabele wymagane przez Better Auth. Do `user` dodaliśmy własne kolumny `role` i `active`.

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  role: userRole("role").notNull().default("rep"),
  active: boolean("active").notNull().default(true),
  // Ostatnie logowanie, do kolumny „Ostatnio aktywny” na ekranie Zespół. Ustawia je hook w lib/auth.ts.
  // Z sesji tego nie wyczytamy, bo wylogowanie i dezaktywacja je usuwają.
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("session_user_id_idx").on(table.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [index("account_user_id_idx").on(table.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)],
);

// Zaproszenia do zespołu. Szef tworzy zaproszenie i przekazuje link, a zaproszona osoba sama ustawia hasło.
// Trzymamy tylko skrót tokenu z linku, więc wyciek bazy nie daje działających linków (i z tego samego
// powodu linku nie da się pokazać drugi raz, można jedynie wygenerować nowy).
export const teamInvite = pgTable(
  "team_invite",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    // Zawsze małymi literami, tak jak e-mail w koncie Better Auth.
    email: text("email").notNull(),
    role: userRole("role").notNull(),
    tokenHash: text("token_hash").notNull().unique(),
    invitedBy: text("invited_by").references(() => user.id, { onDelete: "set null" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    // Wykorzystane zaproszenia zostają jako ślad, kto kogo i kiedy zaprosił.
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // Jedno oczekujące zaproszenie na adres. Drugie zamiast nowego linku tylko by myliło.
    uniqueIndex("team_invite_pending_email_idx").on(table.email).where(sql`accepted_at is null`),
  ],
);

// Linki do zmiany hasła dla istniejących kont. Aplikacja nie wysyła maili, więc zapomniane hasło
// załatwia szef: tworzy link na ekranie Zespół i przekazuje go dalej. Token trzymamy tak jak w zaproszeniach.
export const passwordReset = pgTable(
  "password_reset",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // Jeden niewykorzystany link na konto: nowy zastępuje poprzedni, a ten indeks pilnuje tego także przy wyścigu.
    uniqueIndex("password_reset_pending_user_idx").on(table.userId).where(sql`used_at is null`),
  ],
);

// Leady. Statusy idą w kolejności drogi klienta: nowy, kontakt, oferta, a na końcu umowa albo utracony.
export const leadStatus = pgEnum("lead_status", LEAD_STATUSES);
export const leadSource = pgEnum("lead_source", LEAD_SOURCES);

// Importy z Excela/CSV: kto, kiedy, z jakiego pliku i z jakim skutkiem. Ślad audytowy, a leady
// z importu wskazują na swój wpis (lead.import_id), więc wiadomo, skąd się wzięły.
export const leadImport = pgTable("lead_import", {
  id: uuid("id").primaryKey().defaultRandom(),
  // Null po usunięciu konta, jak w historii leada.
  actorId: text("actor_id").references(() => user.id, { onDelete: "set null" }),
  fileName: text("file_name").notNull(),
  /** Niepuste wiersze z danymi w pliku. */
  rowCount: integer("row_count").notNull(),
  importedCount: integer("imported_count").notNull(),
  skippedDuplicates: integer("skipped_duplicates").notNull(),
  skippedInvalid: integer("skipped_invalid").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const lead = pgTable(
  "lead",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    phone: text("phone").notNull(),
    // Same cyfry z telefonu, liczone przez bazę. Po nich szukamy i wykrywamy duplikaty,
    // więc „500 000 002” i „500000002” to ten sam numer.
    phoneDigits: text("phone_digits")
      .notNull()
      .generatedAlwaysAs(sql`regexp_replace(phone, '[^0-9]', '', 'g')`),
    email: text("email"),
    city: text("city"),
    // Tekst, a nie enum: w formularzu wybiera się z listy, ale handlowcy często dopisują
    // szczegóły, np. „Fotowoltaika 8 kWp”.
    interest: text("interest"),
    status: leadStatus("status").notNull().default("new"),
    source: leadSource("source").notNull(),
    // Brak opiekuna = lead nieprzypisany. Po usunięciu konta handlowca leady wracają do puli.
    ownerId: text("owner_id").references(() => user.id, { onDelete: "set null" }),
    nextContactAt: timestamp("next_contact_at", { withTimezone: true }),
    nextContactNote: text("next_contact_note"),
    // W pełnych złotych, oferty fotowoltaiki nie mają groszy.
    offerValue: integer("offer_value"),
    // Kiedy klient zgodził się na przetwarzanie danych (RODO). Null = brak zgody.
    consentAt: timestamp("consent_at", { withTimezone: true }),
    // Z którego importu pochodzi lead. Bez indeksu: dziś nic nie pyta o leady danego importu.
    importId: uuid("import_id").references(() => leadImport.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    // Oba indeksy mają kolumny w tej samej kolejności co sortowanie listy (lib/dal/leads.ts),
    // więc Postgres czyta od razu jedną stronę wyników, bez sortowania całej tabeli.
    // Pierwszy służy szefowi i widokom „dziś”/„zaległe”, drugi liście handlowca.
    index("lead_queue_idx").on(table.nextContactAt.asc().nullsLast(), table.createdAt.desc(), table.id),
    index("lead_owner_queue_idx").on(
      table.ownerId,
      table.nextContactAt.asc().nullsLast(),
      table.createdAt.desc(),
      table.id,
    ),
    // Wyszukiwanie fragmentu tekstu (ilike '%…%'). f_unaccent i pg_trgm tworzy migracja 0002.
    index("lead_name_search_idx").using("gin", sql`f_unaccent(${table.name}) gin_trgm_ops`),
    index("lead_city_search_idx").using("gin", sql`f_unaccent(${table.city}) gin_trgm_ops`),
    // Od Postgresa 14 ten sam indeks obsługuje też porównanie `=`, więc wystarczy do szukania duplikatów.
    index("lead_phone_digits_search_idx").using("gin", table.phoneDigits.op("gin_trgm_ops")),
    // Import: duplikaty całej paczki numerów naraz (`right(...) = any(...)`). Ostatnie 9 cyfr to phoneKey()
    // z lib/leads.ts. Do pojedynczego numeru wystarcza indeks wyżej, do tysiąca naraz już nie (lib/dal/import.ts).
    index("lead_phone_key_idx").on(sql`right(${table.phoneDigits}, 9)`),
    // Dashboard: leady dodane w wybranym okresie i w poprzednim, do porównania.
    index("lead_created_idx").on(table.createdAt),
    // Dashboard: stan otwartych leadów według handlowca (dziś, zaległe, oferty w toku). Częściowy,
    // bo z czasem zamknięte leady to większość tabeli. Ma wszystkie kolumny, o które pyta dashboard,
    // więc Postgres nie musi zaglądać do samej tabeli. Warunek w zapytaniu musi brzmieć tak samo (lib/dal/dashboard.ts).
    index("lead_open_idx")
      .on(table.ownerId, table.status, table.nextContactAt, table.offerValue)
      .where(sql`status not in ('won', 'lost')`),
  ],
);

// Powiadomienia w aplikacji. Zdarzenia (nowy lead z formularza, przypisanie) zapisujemy w tej samej transakcji
// co samą zmianę. Powiadomienia zależne od czasu (termin kontaktu, zaległość, podsumowanie dnia) powstają
// „z opóźnieniem”, przy pierwszym żądaniu danej osoby po ich chwili (lib/dal/notifications.ts), dlatego
// created_at to chwila zdarzenia, a nie zapisu.
export const notificationType = pgEnum("notification_type", NOTIFICATION_TYPES);

export const notification = pgTable(
  "notification",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    type: notificationType("type").notNull(),
    // Usunięty lead zabiera swoje powiadomienia ze sobą (np. przy resecie demo).
    leadId: uuid("lead_id").references(() => lead.id, { onDelete: "cascade" }),
    data: jsonb("data").$type<NotificationData>().notNull(),
    // Klucz powiadomień czasowych, np. „due:<lead>:<termin>”. Unikalny na osobę, więc dwa równoległe
    // żądania nie utworzą tego samego powiadomienia dwa razy. Zdarzenia go nie mają.
    dedupeKey: text("dedupe_key"),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .default(sql`clock_timestamp()`),
  },
  (table) => [
    uniqueIndex("notification_dedupe_idx").on(table.userId, table.dedupeKey).where(sql`dedupe_key is not null`),
    // Lista powiadomień osoby, od najnowszych, i sprzątanie starych. `id` jak w sortowaniu listy,
    // żeby Postgres czytał gotową kolejność i kończył po pierwszej stronie, zamiast sortować wszystko.
    index("notification_user_idx").on(table.userId, table.createdAt.desc(), table.id.desc()),
    // Licznik nieprzeczytanych w sidebarze, liczony przy każdym żądaniu.
    index("notification_unread_idx").on(table.userId).where(sql`read_at is null`),
    // Usunięcie leada kasuje jego powiadomienia; bez indeksu każde usunięcie przeszukiwałoby całą tabelę.
    index("notification_lead_idx").on(table.leadId),
  ],
);

// Stan wersji demo: kiedy dane ostatnio wróciły do stanu początkowego. Reset odpala się przy wejściu
// do demo, gdy od tej chwili minęło dość czasu (lib/demo-reset.ts). Zawsze jeden wiersz.
export const demoState = pgTable(
  "demo_state",
  {
    id: integer("id").primaryKey().default(1),
    resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
  },
  (table) => [check("demo_state_single_row", sql`${table.id} = 1`)],
);

// Zgłoszenia z publicznego formularza (/wycena), tylko na potrzeby limitu: ile zapytań przyszło z jednego
// adresu IP w ostatniej godzinie. Zamiast adresu trzymamy jego skrót HMAC z sekretem aplikacji, a wiersze
// starsze niż doba usuwa każde kolejne zgłoszenie (lib/dal/public-lead.ts).
// Bez indeksów: globalny limit zgłoszeń na godzinę razy doba to najwyżej kilka tysięcy wierszy,
// a przy takiej tabeli Postgres i tak wybiera pełny odczyt (sprawdzone EXPLAIN ANALYZE).
export const formSubmission = pgTable("form_submission", {
  id: uuid("id").primaryKey().defaultRandom(),
  ipHash: text("ip_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Historia leada: notatki z rozmów i zdarzenia (zmiana statusu, przypisania, terminu).
// Zdarzenia tylko dopisujemy, nigdy nie edytujemy, więc to też ślad, kto co zmienił.
export const activityType = pgEnum("activity_type", ACTIVITY_TYPES);

export const leadActivity = pgTable(
  "lead_activity",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    leadId: uuid("lead_id")
      .notNull()
      .references(() => lead.id, { onDelete: "cascade" }),
    // Kto to zrobił. Null przy zdarzeniach bez autora (np. lead z formularza) albo po usunięciu konta.
    actorId: text("actor_id").references(() => user.id, { onDelete: "set null" }),
    type: activityType("type").notNull(),
    // Treść notatki. Przy zdarzeniach pusta.
    body: text("body"),
    // Szczegóły zdarzenia, np. { from: "new", to: "contact" }. Kształt zależy od `type` (ActivityData w lib/leads.ts).
    // Nazwiska zapisujemy tak, jak brzmiały w chwili zdarzenia, bo historia ma pokazywać ówczesny stan.
    data: jsonb("data").$type<ActivityData>(),
    // clock_timestamp(), a nie now(): now() to czas początku transakcji, więc notatka i ustawiony
    // razem z nią termin dostałyby identyczny czas, a ich kolejność w historii byłaby przypadkowa.
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .default(sql`clock_timestamp()`),
  },
  (table) => [
    index("lead_activity_lead_idx").on(table.leadId, table.createdAt.desc()),
    // Dashboard: zmiany statusu w wybranym okresie (lejek i umowy). Notatek i innych zdarzeń jest
    // dużo więcej, a dashboard ich nie potrzebuje, stąd indeks częściowy.
    index("lead_activity_status_idx").on(table.createdAt).where(sql`type = 'status_changed'`),
    // Zespół: ostatnia czynność każdej osoby (kolumna „Ostatnio aktywny”), czytana z końca indeksu.
    index("lead_activity_actor_idx").on(table.actorId, table.createdAt),
  ],
);
