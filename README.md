# Kontakto

CRM do leadów dla małych zespołów sprzedaży (szef + handlowcy). Projekt portfolio i demo pod zlecenia.

Stack: Next.js 16 (App Router, Cache Components), TypeScript, PostgreSQL + Drizzle ORM, Better Auth, Base UI, Tailwind CSS 4.

## Uruchomienie lokalne

1. Zależności: `pnpm install`
2. Środowisko: skopiuj `.env.example` do `.env` i uzupełnij `BETTER_AUTH_SECRET`, `DEMO_PASSWORD` i `CRON_SECRET`.
3. Baza: `docker compose up -d` (Postgres 17 na porcie 5432; dane logowania jak w `.env.example`).
4. Schemat: `pnpm db:migrate`
5. Dane demo: `pnpm db:seed` zakłada konta (szef `ewa.demo@example.com`, handlowiec `adam.probny@example.com`, hasło z `DEMO_PASSWORD`, min. 8 znaków) i wgrywa fikcyjne leady. Można go uruchamiać wielokrotnie, leady wracają wtedy do stanu początkowego.
6. Start: `pnpm dev` i http://localhost:3000

## Wdrożenie demo (Vercel + Neon)

1. **Baza na Neon.** Utwórz projekt i skopiuj dwa adresy: zwykły (do migracji) i z `-pooler` w nazwie hosta (dla aplikacji, bo funkcje na Vercelu otwierają wiele krótkich połączeń).
2. **Schemat i dane demo** uruchom lokalnie, wskazując bazę Neon zwykłym adresem:
   `DATABASE_URL=… pnpm db:migrate`, a potem `DATABASE_URL=… DEMO_PASSWORD=… pnpm db:seed`.
3. **Zmienne na Vercelu** (Settings → Environment Variables):

   | Zmienna | Wartość |
   |---|---|
   | `DATABASE_URL` | adres Neon z `-pooler` |
   | `BETTER_AUTH_SECRET` | losowy, np. `openssl rand -base64 32` |
   | `BETTER_AUTH_URL` | adres wdrożenia, np. `https://kontakto.vercel.app` |
   | `DEMO_MODE` | `true` |
   | `DEMO_PASSWORD` | to samo hasło co przy seedzie |
   | `CRON_SECRET` | losowy, min. 16 znaków, np. `openssl rand -hex 32` |

4. **Reset danych demo.** Odwiedzający mogą w demo prawie wszystko zmieniać (tylko kont, na które logują przyciski demo, nie da się dezaktywować, zmienić im roli ani hasła), więc dane wracają do stanu początkowego (`lib/demo-reset.ts`):
   - przy kliknięciu „Wejdź jako…”, jeśli od ostatniego resetu minęło 30 minut (`DEMO_RESET_MINUTES` w `lib/demo.ts`, chwila resetu w tabeli `demo_state`). Bez harmonogramu co pół godziny baza na Neon pracuje tylko wtedy, gdy ktoś odwiedza demo, więc nie zużywa darmowego limitu czasu pracy;
   - raz na dobę przez Vercel Cron (`vercel.json`, `/api/cron/reset-demo`), żeby sprzątnąć także bez odwiedzających, np. zgłoszenia z formularza wyceny. Endpoint działa tylko przy `DEMO_MODE=true` i z nagłówkiem `Authorization: Bearer <CRON_SECRET>`; ręcznie: `curl -H "Authorization: Bearer $CRON_SECRET" https://kontakto.vercel.app/api/cron/reset-demo`.

## Skrypty

| Skrypt | Opis |
|---|---|
| `pnpm dev` / `build` / `start` | Next.js |
| `pnpm typecheck` / `lint` / `test` | TypeScript, ESLint, Vitest |
| `pnpm db:generate` | nowa migracja po zmianie `lib/db/schema.ts` |
| `pnpm db:migrate` | zastosowanie migracji z `drizzle/` |
| `pnpm db:studio` | podgląd bazy w Drizzle Studio |
| `pnpm db:seed` | konta i leady demo (od nowa) |

## Struktura

Kod używany tylko przez jedną trasę leży obok niej (np. formularz i akcje logowania w `app/login/`), a wspólny w `components/` i `lib/`.

- `app/(app)/`: strony dostępne po zalogowaniu, wspólny layout z sidebarem i akcje (np. wylogowanie); poniżej 768 px sidebar chowa się, a jego miejsce zajmuje dolny pasek zakładek (`mobile-nav.tsx`, `mobile-tabs.tsx`: Dziś, Leady, Powiadomienia i „Więcej” z wyszukiwaniem, pozostałymi ekranami i wylogowaniem)
- `app/(app)/dzis/`: „Mój dzień”, ekran startowy na telefonie (zaległe i dzisiejsze kontakty jako karty z przyciskiem telefonu); u szefa leady całego zespołu
- `app/(app)/dashboard/`: dashboard z okresem w adresie (szef widzi zespół, handlowiec swoje liczby); `/` tu przekierowuje
- `app/(app)/leady/`: lista leadów z widokami i wyszukiwarką; na telefonie karty (`lead-card.tsx`) zamiast tabeli i pływający przycisk „Dodaj lead”
- `app/(app)/leady/[id]/`: karta leada (status, notatki, historia, przypisanie) i jej akcje; na telefonie bez paska zakładek, z dolnym paskiem „Zmień status” / „Dodaj notatkę” i szczegółami pod „…”
- `app/(app)/pipeline/`: tablica leadów według statusu, z przeciąganiem kart i filtrami w adresie
- `app/(app)/_search/`: okno „Szukaj” z sidebara i pod Ctrl+K / Cmd+K: do 8 leadów (ten sam filtr, uprawnienia i kolejność co lista, przez `searchLeads` w `lib/dal/leads.ts` i `app/api/szukaj`), link „Pokaż wszystkie wyniki” do `/leady?q=…` i skróty do ekranów; zapytanie idzie po krótkiej przerwie w pisaniu, a nieaktualne jest przerywane
- `app/(app)/_new-lead/`: panel „Nowy lead” wspólny dla listy i pipeline (folder z `_` nie jest trasą); `validation.ts` ma też reguły pól wspólne z importem
- `app/(app)/import/`: import leadów z .xlsx/.csv (tylko szef): kreator w czterech krokach, odczyt pliku na serwerze (`read-file.ts`, z ochroną przed „bombą zip”), dopasowanie kolumn i walidacja wierszy (`mapping.ts`, ta sama w podglądzie i przy zapisie)
- `app/(app)/zespol/`: zespół (tylko szef): konta i oczekujące zaproszenia, zaproszenie przez link do skopiowania (aplikacja nie wysyła maili), zmiana roli, link do zmiany hasła (zamiast „zapomniałem hasła” wysyłanego mailem), dezaktywacja z przekazaniem otwartych leadów handlowcowi albo do puli, ponowna aktywacja
- `app/(app)/powiadomienia/`: powiadomienia w aplikacji (nowy lead z formularza dla szefa, przypisanie, czas zadzwonić, zaległy kontakt, podsumowanie dnia), z licznikiem nieprzeczytanych w sidebarze; kliknięcie oznacza powiadomienie jako przeczytane i otwiera kartę leada
- `app/zaproszenie/[token]/`: publiczna strona z linku zaproszenia, na której nowa osoba ustawia hasło i od razu się loguje
- `app/nowe-haslo/[token]/`: publiczna strona z linku do zmiany hasła: nowe hasło, wylogowanie starych sesji i od razu logowanie
- `app/wycena/`: publiczny formularz wyceny na stronie fikcyjnej firmy SłonecznaMoc: zgłoszenie od razu zakłada lead ze źródłem „Formularz” w puli nieprzypisanych; walidacja w `validation.ts` korzysta z reguł pól panelu „Nowy lead”, a strona jest statyczna poza ukrytym polem z podpisanym czasem otwarcia
- `app/login/`: strona logowania, formularz, akcje i walidacja (w trybie demo z linkiem do formularza wyceny)
- `app/api/auth/[...all]`: endpoint Better Auth; `app/api/cron/reset-demo`: reset danych demo
- `components/ui/`: komponenty na bazie Base UI, ostylowane tokenami z Figmy (m.in. `modal.tsx`, okno na środku ekranu; `sheet.tsx`, panel wysuwany od dołu na telefonie; `state-message.tsx`, jeden wygląd dla pustych list, braku dostępu, 404 i błędów; `skeleton.tsx`, szkielety w miejscu wczytywanej treści)
- `components/error-state.tsx`, `app/(app)/error.tsx`, `app/error.tsx`, `app/global-error.tsx`: nieoczekiwany błąd strony z „Spróbuj ponownie” i kodem błędu do odszukania w logach (po zalogowaniu sidebar zostaje na miejscu); `components/error-boundary.tsx`: to samo dla fragmentu strony (`catchError`), np. na liście leadów błąd zajmuje tylko miejsce listy, a nagłówek zostaje; `app/not-found.tsx`: strona dla nieistniejących adresów
- `lib/dal/`: dostęp do sesji i danych z kontrolą uprawnień (zmiany leada w transakcjach razem z wpisem w historii), jedyne miejsce, z którego strony o nie pytają (szef widzi wszystkie leady, handlowiec tylko swoje); `import.ts` zapisuje import w jednej transakcji razem z rekordem w `lead_import`; `team.ts` zarządza kontami (blokuje zmieniane konto razem z aktywnymi szefami, żeby zespół nie został bez szefa); `invite.ts` i `password-reset.ts` działają bez sesji, a uprawnieniem jest token z linku (`link-token.ts`, w bazie tylko jego skrót SHA-256); `public-lead.ts` zapisuje lead z formularza wyceny, też bez sesji, więc sam pilnuje limitu zgłoszeń (tabela `form_submission` ze skrótem HMAC adresu IP, wiersze sprzed doby znikają przy kolejnym zgłoszeniu); `notifications.ts` zapisuje powiadomienia o zdarzeniach w transakcji ze zmianą, a powiadomienia czasowe tworzy bez crona, przy żądaniu (jedno zapytanie dopisuje brakujące i liczy nieprzeczytane, unikalny klucz chroni przed duplikatami)
- `lib/public-form.ts`: ochrona formularza wyceny przed spamem: pole-pułapka, podpisany czas otwarcia (wysłanie szybciej niż w 3 s albo po dobie jest odrzucane) i limity (5 zgłoszeń na godzinę z jednego IP, 200 na godzinę łącznie)
- `lib/leads.ts`: statusy, źródła i opis terminu kontaktu; `lib/dates.ts`: daty w polskiej strefie czasowej
- `lib/search.ts`: przygotowanie frazy wyszukiwania (spacje, długość) i cyfr do szukania po telefonie („+48 500 000 002” znajdzie „500 000 002”)
- `lib/team.ts`: reguły zespołu wspólne dla menu i serwera (kogo można dezaktywować, zmienić mu rolę albo dać link do hasła), ważność zaproszeń, „ostatnio aktywny”; `lib/password.ts`: wymagania co do nowego hasła
- `lib/notifications.ts`: rodzaje powiadomień, ich treść, adres po kliknięciu i opis czasu („10 min temu”, „wczoraj, 16:20”)
- `lib/dashboard.ts`: okresy dashboardu, procenty i porównania z poprzednim okresem (liczby liczy `lib/dal/dashboard.ts`)
- `lib/auth.ts`: konfiguracja Better Auth; `lib/db/`: schemat i klient Drizzle
- `lib/demo.ts`, `lib/demo-leads.ts`, `lib/demo-reset.ts`: konta, leady i reset danych demo (także zespół: przykładowe nieaktywne konto i oczekujące zaproszenie, a konta założone z zaproszeń przez odwiedzających znikają; zeruje się też limit formularza wyceny; przykładowe powiadomienia powstają z historii demo z ostatniego tygodnia)
- `proxy.ts`: szybkie przekierowanie niezalogowanych na `/login` (poza formularzem wyceny i stronami z linków zaproszenia i zmiany hasła)
- `public/przyklad-importu.xlsx`: przykładowy arkusz do importu (fikcyjne leady, dwa numery już obecne w demo, powtórka w pliku i błędne wiersze)
- `drizzle/`: migracje SQL (0002 jest pisana ręcznie: rozszerzenia `pg_trgm` i `unaccent` do wyszukiwania)

Tokeny (kolory, promienie, typografia) są w `app/globals.css` i odpowiadają zmiennym z pliku Figma „Kontakto: CRM do leadów”.
