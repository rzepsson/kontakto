# Kontakto

*[English](README.md)*

CRM do leadów dla małych zespołów sprzedaży: szef i kilku handlowców. Leady przychodzą z formularza na stronie, z telefonu albo z importu z Excela, a każdy ma status, notatki i datę następnego kontaktu.

Projekt portfolio i działające demo pod zlecenia typu „prosty CRM dla małej firmy”. Najpierw zaprojektowałem go w Figmie (design system, ekrany desktop, stany i wersja mobilna), a potem zbudowałem w Next.js. Dane w demo są fikcyjne, a firma SłonecznaMoc (doradztwo energetyczne) jest wymyślona.

**Demo:** [kontakto-demo.vercel.app](https://kontakto-demo.vercel.app). Na ekranie logowania są przyciski „Wejdź jako szef” i „Wejdź jako handlowiec”, bez zakładania konta. Możesz zmieniać, co chcesz: dane wracają do stanu początkowego przy logowaniu, jeśli od ostatniego resetu minęło pół godziny.
**Projekt w Figmie:** [Kontakto: CRM do leadów](https://www.figma.com/design/Q4rOErlFkWxIKN0eD2gAjY)

**Stack:** Next.js 16 (App Router, Cache Components) · TypeScript · PostgreSQL + Drizzle ORM · Better Auth · Base UI · Tailwind CSS 4 · Zod · Vitest

## Zrzuty ekranu

Pipeline: leady w kolumnach według statusu, z przeciąganiem kart i filtrami zapisanymi w adresie. Nad kolumnami ofert i umów widać ich łączną wartość.

![Pipeline](docs/screenshots/pipeline.png)

Karta leada: status jednym kliknięciem, zaległy kontakt z szybkim przesunięciem terminu, notatki z rozmów i pełna historia zmian.

![Karta leada](docs/screenshots/lead.png)

Dashboard szefa: nowe leady, konwersja, oferty w toku, lejek sprzedaży, źródła leadów i wyniki każdego handlowca, za 7 dni, 30 dni albo kwartał.

![Dashboard](docs/screenshots/dashboard.png)

Import z Excela: kolumny rozpoznane po nagłówkach, przykładowe wartości i podsumowanie przed zapisem (gotowe wiersze, możliwe duplikaty, błędy).

![Import z Excela](docs/screenshots/import.png)

<details>
<summary>Formularz wyceny, logowanie i wersja na telefon</summary>

Publiczny formularz na stronie fikcyjnej firmy. Zgłoszenie od razu zakłada lead w puli nieprzypisanych.

![Formularz wyceny](docs/screenshots/quote-form.png)

![Logowanie](docs/screenshots/login.png)

Na telefonie sidebar zamienia się w dolny pasek zakładek, a lista leadów w karty z przyciskiem telefonu.

<img src="docs/screenshots/mobile.png" alt="Lista leadów na telefonie" width="320">

</details>

## Uruchomienie

```bash
pnpm install
cp .env.example .env     # uzupełnij BETTER_AUTH_SECRET, DEMO_PASSWORD i CRON_SECRET
docker compose up -d     # Postgres 17 na porcie 5432
pnpm db:migrate
pnpm db:seed             # konta demo i fikcyjne leady; można uruchamiać wielokrotnie
pnpm dev
```

Seed zakłada konto szefa (`ewa.demo@example.com`) i handlowca (`adam.probny@example.com`) z hasłem z `DEMO_PASSWORD`. Wdrożenie na Vercel + Neon, wszystkie skrypty i opis struktury katalogów są w [docs/architecture.md](docs/architecture.md).

## Co jest w aplikacji?

- **Role** - szef widzi cały zespół i wszystkie leady, handlowiec tylko swoje. Uprawnienia sprawdza serwer, nie tylko interfejs.
- **Leady** - lista z widokami (do kontaktu dziś, zaległe, nieprzypisane) i wyszukiwarką, pipeline z przeciąganiem, karta leada z notatkami i historią.
- **Import z Excela i CSV** - kreator w czterech krokach: plik, dopasowanie kolumn z podglądem, duplikaty, zapis. Plik jest czytany na serwerze, z ochroną przed „bombą zip”.
- **Formularz wyceny** - publiczna strona, z której zgłoszenie trafia prosto do CRM. Spam zatrzymują pole-pułapka, podpisany czas otwarcia formularza i limity zgłoszeń.
- **Powiadomienia w aplikacji** - nowy lead z formularza, przypisanie, czas zadzwonić, zaległy kontakt i podsumowanie dnia, z licznikiem nieprzeczytanych.
- **Zespół** - zaproszenia przez link, zmiana roli, link do zmiany hasła, dezaktywacja z przekazaniem otwartych leadów.
- **Wyszukiwanie globalne** pod Ctrl+K / Cmd+K, z tymi samymi uprawnieniami co lista.
- **Wersja mobilna** - ekran „Mój dzień” z dzisiejszymi i zaległymi kontaktami, dolny pasek zakładek, panele wysuwane od dołu.
- **Stany** - puste listy, szkielety ładowania, brak dostępu, 404 i błędy z kodem do odszukania w logach. Błąd fragmentu strony nie zabiera całego ekranu.

Aplikacja nie wysyła maili ani wiadomości: zaproszenia i linki do zmiany hasła kopiuje się ręcznie, a powiadomienia działają tylko w aplikacji.

## Kilka decyzji, o których warto wspomnieć

**Jedno miejsce dostępu do danych.** Strony nie pytają bazy bezpośrednio, tylko przez `lib/dal/`, który sprawdza sesję i uprawnienia. Zmiana leada zapisuje się w jednej transakcji razem z wpisem w historii, więc historia nie rozjedzie się z danymi.

**Te same reguły w formularzu i w imporcie.** Walidacja pól jest wspólna dla panelu „Nowy lead”, formularza wyceny i importu, a dopasowanie kolumn działa tak samo w podglądzie i przy zapisie. Import zapisuje się w całości albo wcale.

**Powiadomienia czasowe bez crona.** „Czas zadzwonić” i „zaległy kontakt” powstają przy żądaniu: jedno zapytanie dopisuje brakujące powiadomienia i liczy nieprzeczytane, a unikalny klucz chroni przed duplikatami.

**Linki zamiast maili.** Uprawnieniem z linku zaproszenia albo zmiany hasła jest token, a w bazie leży tylko jego skrót SHA-256.

**Demo, które sprząta po sobie.** Odwiedzający mogą prawie wszystko zmieniać, więc dane wracają do stanu początkowego przy logowaniu, jeśli od ostatniego resetu minęło 30 minut, i raz na dobę przez Vercel Cron. Bez harmonogramu co pół godziny baza na Neon pracuje tylko wtedy, gdy ktoś odwiedza demo.

## Testy

```bash
pnpm test        # Vitest
pnpm typecheck
pnpm lint
```

24 pliki testów jednostkowych obejmują m.in. walidację formularzy, dopasowanie kolumn i odczyt pliku przy imporcie, ochronę formularza wyceny, reguły zespołu, dashboard, wyszukiwanie, daty i powiadomienia.
