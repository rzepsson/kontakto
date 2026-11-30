import { LayoutDashboard } from "lucide-react";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/dal/user";
import { PeriodChips, PeriodNav } from "./period-nav";

// Nagłówek jest w layoucie, a nie na stronie: przy zmianie okresu zmienia się tylko ?okres=,
// a Next renderuje wtedy od nowa wyłącznie stronę pod layoutem. Tytuł i chipy stoją więc w miejscu,
// a doładowują się same liczby.
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-0 flex-1 flex-col">
      <header className="flex h-13 shrink-0 items-center gap-2.5 border-b border-border px-5">
        <LayoutDashboard aria-hidden className="size-5 text-fg-secondary" />
        <Suspense fallback={<h1 className="text-h2">Dashboard</h1>}>
          <Title />
        </Suspense>
        {/* useSearchParams przy pierwszym wejściu czeka na adres, więc do tego czasu chipy bez zaznaczenia. */}
        <Suspense fallback={<PeriodChips />}>
          <PeriodNav />
        </Suspense>
      </header>
      {children}
    </main>
  );
}

async function Title() {
  const { role } = await getCurrentUser();
  return <h1 className="text-h2">{role === "manager" ? "Dashboard zespołu" : "Mój dashboard"}</h1>;
}
