import { Check, Sun } from "lucide-react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { formStartToken } from "@/lib/dal/public-lead";
import { QuoteForm } from "./quote-form";

// Publiczna strona fikcyjnej firmy SłonecznaMoc z formularzem wyceny. Zgłoszenie trafia od razu
// do CRM jako lead ze źródłem „Formularz”, do puli nieprzypisanych.

export const metadata: Metadata = {
  // Bez dopisku „· Kontakto” z szablonu: to strona firmy, a nie część CRM.
  title: { absolute: "Bezpłatna wycena fotowoltaiki i pompy ciepła · SłonecznaMoc" },
  description: "Zostaw kontakt, a doradca SłonecznaMocy oddzwoni i umówi bezpłatny audyt. Firma fikcyjna, strona demonstracyjna.",
};

const BENEFITS = [
  "Bez zobowiązań, audyt na miejscu gratis",
  "Ponad 400 instalacji na Dolnym Śląsku (dane fikcyjne)",
  "Jeden doradca od wyceny do montażu",
];

export default function QuotePage() {
  return (
    <div className="flex flex-1 flex-col bg-surface sm:bg-hover">
      <header className="bg-surface">
        <div className="mx-auto flex h-16 max-w-300 items-center gap-2 px-5 sm:px-8 xl:px-0">
          <Sun aria-hidden className="size-5 text-fg-secondary" />
          <span className="text-h3">
            SłonecznaMoc<span className="max-sm:hidden"> · doradztwo energetyczne</span>
          </span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-300 flex-col gap-6 px-5 pt-4 pb-16 sm:gap-10 sm:px-8 sm:pt-10 lg:flex-row lg:items-start lg:gap-20 lg:pt-16 xl:px-0">
        <section aria-labelledby="quote-title" className="flex flex-col gap-3 sm:gap-4 lg:flex-1 lg:pt-6">
          <h1
            id="quote-title"
            className="text-[26px]/8 font-semibold tracking-[-0.025em] sm:text-[40px]/[46px]"
          >
            Bezpłatna wycena fotowoltaiki lub pompy ciepła
          </h1>
          <p className="text-fg-secondary sm:text-base/6">
            Zostaw kontakt, a doradca oddzwoni i umówi bezpłatny audyt. Policzymy opłacalność i sprawdzimy
            dofinansowanie (Czyste Powietrze, Mój Prąd).
          </p>
          <ul className="flex flex-col text-[15px]/7 max-sm:hidden">
            {BENEFITS.map((benefit) => (
              <li key={benefit} className="flex items-center gap-2.5">
                <Check aria-hidden className="size-3.5 shrink-0" />
                {benefit}
              </li>
            ))}
          </ul>
        </section>

        <div className="w-full shrink-0 sm:rounded-xl sm:border sm:border-border sm:bg-surface sm:px-6 sm:pt-6 sm:pb-5 sm:shadow-md lg:w-115">
          <QuoteForm>
            {/* Czas otwarcia formularza musi pochodzić z chwili wejścia na stronę, a nie z budowania aplikacji,
                dlatego tylko to ukryte pole czeka na żądanie, a reszta strony jest gotowa od razu. */}
            <Suspense fallback={null}>
              <FormStartField />
            </Suspense>
          </QuoteForm>
        </div>
      </main>
    </div>
  );
}

async function FormStartField() {
  await connection();
  // autoComplete="off", bo inaczej Chrome po odświeżeniu strony przywraca w polu stary podpis zamiast nowego.
  return <input type="hidden" name="startedAt" value={formStartToken()} autoComplete="off" />;
}
