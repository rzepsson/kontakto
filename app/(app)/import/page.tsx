import { ArrowLeft, Lock, Upload } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { buttonClassName } from "@/components/ui/button";
import { LoadingLabel, Skeleton } from "@/components/ui/skeleton";
import { StateMessage } from "@/components/ui/state-message";
import { canImport } from "@/lib/dal/import";
import { getAssignableUsers } from "@/lib/dal/lead";
import { ImportWizard } from "./import-wizard";

export const metadata: Metadata = {
  title: "Import z Excela",
};

export default function ImportPage() {
  return (
    <main className="flex min-h-0 flex-1 flex-col">
      <header className="flex h-13 shrink-0 items-center gap-2.5 border-b border-border px-5">
        <Upload aria-hidden className="size-5 text-fg-secondary" />
        <h1 className="text-h2">Import leadów z Excela / CSV</h1>
      </header>

      <div className="min-h-0 flex-1 overflow-auto">
        {/* Kto może importować, wiadomo dopiero z sesji, więc treść renderuje się przy żądaniu. */}
        <Suspense
          fallback={
            // Układ pierwszego kroku kreatora: kroki u góry i pole na plik.
            <div aria-busy className="mx-auto flex w-full max-w-220 flex-col gap-5 px-5 py-7">
              <LoadingLabel>Wczytuję import…</LoadingLabel>
              <Skeleton className="h-6 w-full max-w-160" />
              <Skeleton className="h-56 w-full rounded-lg" />
            </div>
          }
        >
          <ImportContent />
        </Suspense>
      </div>
    </main>
  );
}

async function ImportContent() {
  if (!(await canImport())) return <NoAccess />;
  return <ImportWizard assignable={await getAssignableUsers()} />;
}

// Handlowiec nie ma importu w menu, ale może trafić tu z adresu.
function NoAccess() {
  return (
    <StateMessage
      icon={Lock}
      title="Import jest dostępny dla szefa zespołu"
      className="h-full"
      action={
        <Link href="/leady" className={buttonClassName({ variant: "secondary" })}>
          <ArrowLeft aria-hidden />
          Wróć do moich leadów
        </Link>
      }
    >
      Szef wgrywa leady z pliku i rozdziela je w zespole. Pojedynczego klienta dodasz przyciskiem „Dodaj lead” na liście.
    </StateMessage>
  );
}
