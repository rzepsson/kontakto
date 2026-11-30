-- Rozszerzenia do wyszukiwania leadów. Ta migracja jest pisana ręcznie, bo drizzle-kit
-- nie tworzy rozszerzeń ani funkcji. Indeksy, które z nich korzystają, są w kolejnej migracji.

-- pg_trgm: indeksy GIN na trójkach znaków, dzięki którym `ilike '%nowak%'` nie musi czytać całej tabeli.
CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint

-- unaccent: „olesnica” ma znaleźć „Oleśnica”, bo handlowcy często piszą bez polskich znaków.
CREATE EXTENSION IF NOT EXISTS unaccent;--> statement-breakpoint

-- Samo unaccent() nie może trafić do indeksu, bo Postgres uznaje je za zależne od konfiguracji
-- (STABLE). Ta nakładka ze wskazanym na sztywno słownikiem jest IMMUTABLE i nadaje się do indeksu.
CREATE OR REPLACE FUNCTION f_unaccent(text) RETURNS text
  LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
  RETURN public.unaccent('public.unaccent'::regdictionary, $1);
