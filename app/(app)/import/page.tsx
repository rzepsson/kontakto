import { ArrowLeft, Lock, Upload } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { buttonClassName } from "@/components/ui/button";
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
        <Suspense fallback={<p className="p-5 text-small text-fg-muted">Wczytuję…</p>}>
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
    <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
      <span className="grid size-12 place-items-center rounded-lg bg-subtle text-fg-secondary">
        <Lock aria-hidden className="size-5" />
      </span>
      <h2 className="text-h3">Import jest dostępny dla szefa zespołu</h2>
      <p className="max-w-90 text-body text-fg-secondary">
        Szef wgrywa leady z pliku i rozdziela je w zespole. Pojedynczego klienta dodasz przyciskiem „Dodaj lead” na liście.
      </p>
      <Link href="/leady" className={buttonClassName({ variant: "secondary", className: "mt-1" })}>
        <ArrowLeft aria-hidden />
        Wróć do moich leadów
      </Link>
    </div>
  );
}
