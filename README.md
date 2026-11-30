# Kontakto

CRM do leadów dla małych zespołów sprzedaży (szef + handlowcy). Projekt portfolio i demo pod zlecenia.

Stack: Next.js 16 (App Router, Cache Components), TypeScript, PostgreSQL + Drizzle ORM, Better Auth, Base UI, Tailwind CSS 4.

## Uruchomienie lokalne

1. Zależności: `pnpm install`
2. Środowisko: skopiuj `.env.example` do `.env` i uzupełnij `BETTER_AUTH_SECRET` oraz `DEMO_PASSWORD`.
3. Baza: `docker compose up -d` (Postgres 17 na porcie 5432; dane logowania jak w `.env.example`).
4. Schemat: `pnpm db:migrate`
5. Konta demo: `pnpm db:seed` (szef `ewa.demo@example.com`, handlowiec `adam.probny@example.com`, hasło z `DEMO_PASSWORD`).
6. Start: `pnpm dev` i http://localhost:3000

## Skrypty

| Skrypt | Opis |
|---|---|
| `pnpm dev` / `build` / `start` | Next.js |
| `pnpm typecheck` / `lint` / `test` | TypeScript, ESLint, Vitest |
| `pnpm db:generate` | nowa migracja po zmianie `lib/db/schema.ts` |
| `pnpm db:migrate` | zastosowanie migracji z `drizzle/` |
| `pnpm db:studio` | podgląd bazy w Drizzle Studio |
| `pnpm db:seed` | konta demo |

## Struktura

Kod używany tylko przez jedną trasę leży obok niej (np. formularz i akcje logowania w `app/login/`), a wspólny w `components/` i `lib/`.

- `app/(app)/`: strony dostępne po zalogowaniu i ich wspólne akcje (np. wylogowanie)
- `app/login/`: strona logowania, formularz, akcje i walidacja
- `app/api/auth/[...all]`: endpoint Better Auth
- `components/ui/`: komponenty na bazie Base UI, ostylowane tokenami z Figmy
- `lib/dal.ts`: dostęp do sesji i danych z kontrolą uprawnień, jedyne miejsce, z którego strony o nie pytają
- `lib/auth.ts`: konfiguracja Better Auth; `lib/db/`: schemat i klient Drizzle; `lib/demo.ts`: konta demo
- `proxy.ts`: szybkie przekierowanie niezalogowanych na `/login`
- `drizzle/`: migracje SQL

Tokeny (kolory, promienie, typografia) są w `app/globals.css` i odpowiadają zmiennym z pliku Figma „Kontakto: CRM do leadów”.
