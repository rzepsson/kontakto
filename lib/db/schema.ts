import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { LEAD_SOURCES, LEAD_STATUSES } from "../leads";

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

// Leady. Statusy idą w kolejności drogi klienta: nowy, kontakt, oferta, a na końcu umowa albo utracony.
export const leadStatus = pgEnum("lead_status", LEAD_STATUSES);
export const leadSource = pgEnum("lead_source", LEAD_SOURCES);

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
  ],
);
