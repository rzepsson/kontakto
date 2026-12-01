"use client";

import { Logo } from "@/components/brand/logo";
import { ErrorState } from "@/components/error-state";

// Błąd na stronach bez sidebara (logowanie, formularz wyceny, linki z zaproszeń) i w samym layoucie (app).
// Strona główna przekierowuje dalej: na dashboard albo, bez sesji, na logowanie.
export default function RootError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center bg-hover px-6 py-12">
      <Logo />
      <ErrorState error={error} retry={retry} home={{ href: "/", label: "Strona główna" }} className="py-10" />
    </main>
  );
}
