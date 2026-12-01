# Kontakto

*[Polski](README.pl.md)*

A lead CRM for small sales teams: one manager and a few sales reps. Leads come in from a website form, from phone calls or from an Excel import, and each one has a status, notes and a next-contact date.

A portfolio project and a working demo for briefs like "a simple CRM for a small business". I designed it in Figma first (design system, desktop screens, states and the mobile version) and then built it in Next.js. The app is in Polish, the demo data is made up, and SłonecznaMoc, the energy-advisory company it runs for, is fictional.

**Demo:** [kontakto-demo.vercel.app](https://kontakto-demo.vercel.app). The sign-in screen has "Wejdź jako szef" (manager) and "Wejdź jako handlowiec" (sales rep) buttons, no sign-up. Change whatever you like: the data resets on sign-in once half an hour has passed since the last reset.
**Figma design:** [Kontakto: CRM do leadów](https://www.figma.com/design/Q4rOErlFkWxIKN0eD2gAjY)

**Stack:** Next.js 16 (App Router, Cache Components) · TypeScript · PostgreSQL + Drizzle ORM · Better Auth · Base UI · Tailwind CSS 4 · Zod · Vitest

## Screenshots

The pipeline: leads in columns by status, with drag and drop and filters kept in the URL. The offer and contract columns show their total value.

![Pipeline](docs/screenshots/pipeline.png)

A lead: one-click status, an overdue contact with quick rescheduling, call notes and the full change history.

![Lead](docs/screenshots/lead.png)

The manager's dashboard: new leads, conversion, open offers, the sales funnel, lead sources and each rep's numbers, for 7 days, 30 days or the quarter.

![Dashboard](docs/screenshots/dashboard.png)

Excel import: columns matched by their headers, sample values and a summary before anything is saved (ready rows, possible duplicates, errors).

![Excel import](docs/screenshots/import.png)

<details>
<summary>Quote form, sign-in and the phone layout</summary>

A public form on the fictional company's site. Each submission becomes an unassigned lead straight away.

![Quote form](docs/screenshots/quote-form.png)

![Sign-in](docs/screenshots/login.png)

On a phone the sidebar turns into a bottom tab bar and the lead list into cards with a call button.

<img src="docs/screenshots/mobile.png" alt="The lead list on a phone" width="320">

</details>

## Running it

```bash
pnpm install
cp .env.example .env     # fill in BETTER_AUTH_SECRET, DEMO_PASSWORD and CRON_SECRET
docker compose up -d     # Postgres 17 on port 5432
pnpm db:migrate
pnpm db:seed             # demo accounts and made-up leads; safe to run again
pnpm dev
```

The seed creates a manager (`ewa.demo@example.com`) and a sales rep (`adam.probny@example.com`), both with the password from `DEMO_PASSWORD`. Deploying to Vercel + Neon, every script and a tour of the folders are in [docs/architecture.md](docs/architecture.md) (in Polish).

## What's in the app?

- **Roles** - the manager sees the whole team and every lead, a rep only their own. The server enforces it, not just the interface.
- **Leads** - a list with saved views (due today, overdue, unassigned) and search, a drag-and-drop pipeline, and a lead page with notes and history.
- **Excel and CSV import** - a four-step wizard: file, column matching with a preview, duplicates, save. The file is read on the server, with protection against zip bombs.
- **Quote form** - a public page whose submissions land straight in the CRM. Spam is held off by a honeypot field, a signed form-open timestamp and rate limits.
- **In-app notifications** - a new lead from the form, an assignment, time to call, an overdue contact and a daily summary, with an unread counter.
- **Team** - invites by link, role changes, password-reset links, and deactivation that hands open leads over to someone else.
- **Global search** on Ctrl+K / Cmd+K, with the same permissions as the list.
- **Phone layout** - a "My day" screen with today's and overdue contacts, a bottom tab bar and bottom sheets.
- **States** - empty lists, loading skeletons, no access, 404, and errors with a code to look up in the logs. An error in one part of a page doesn't take the whole screen down.

The app sends no email or messages: invites and password-reset links are copied by hand, and notifications live only in the app.

## A few decisions worth mentioning

**One way to the data.** Pages never query the database directly, only through `lib/dal/`, which checks the session and permissions. A change to a lead is written in one transaction together with its history entry, so the history can't drift from the data.

**The same rules in the form and in the import.** Field validation is shared by the "New lead" panel, the quote form and the import, and column matching works the same in the preview and on save. An import is saved in full or not at all.

**Time-based notifications without a cron.** "Time to call" and "overdue contact" are created on request: one query adds the missing notifications and counts the unread ones, and a unique key keeps out duplicates.

**Links instead of email.** The permission behind an invite or a password-reset link is a token, and the database only keeps its SHA-256 hash.

**A demo that cleans up after itself.** Visitors can change almost anything, so the data resets on sign-in if the last reset was more than 30 minutes ago, plus once a day via Vercel Cron. Without a half-hourly schedule, the Neon database only runs while someone is actually using the demo.

## Tests

```bash
pnpm test        # Vitest
pnpm typecheck
pnpm lint
```

24 unit-test files cover form validation, column matching and file reading for the import, the quote-form protection, team rules, the dashboard, search, dates and notifications, among others.
