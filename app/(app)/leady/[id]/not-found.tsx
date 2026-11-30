import { ArrowLeft, SearchX } from "lucide-react";
import Link from "next/link";
import { buttonClassName } from "@/components/ui/button";

// Zły albo nieaktualny link (np. lead usunięty, a dane demo i tak resetują się co noc).
export default function LeadNotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
      <span className="grid size-12 place-items-center rounded-lg bg-subtle text-fg-secondary">
        <SearchX aria-hidden className="size-5" />
      </span>
      <h1 className="text-h3">Nie ma takiego leada</h1>
      <p className="max-w-90 text-body text-fg-secondary">Mógł zostać usunięty albo link jest niepełny.</p>
      <Link href="/leady" className={buttonClassName({ variant: "secondary", className: "mt-1" })}>
        <ArrowLeft aria-hidden />
        Wróć do listy leadów
      </Link>
    </main>
  );
}
