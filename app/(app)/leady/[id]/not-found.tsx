import { ArrowLeft, SearchX } from "lucide-react";
import Link from "next/link";
import { buttonClassName } from "@/components/ui/button";
import { StateMessage } from "@/components/ui/state-message";

// Zły albo nieaktualny link (np. lead usunięty, a dane demo i tak co jakiś czas wracają do stanu początkowego).
export default function LeadNotFound() {
  return (
    <main className="flex flex-1 flex-col">
      <StateMessage
        as="h1"
        icon={SearchX}
        title="Nie ma takiego leada"
        className="flex-1"
        action={
          <Link href="/leady" className={buttonClassName({ variant: "secondary" })}>
            <ArrowLeft aria-hidden />
            Wróć do listy leadów
          </Link>
        }
      >
        Mógł zostać usunięty albo link jest niepełny.
      </StateMessage>
    </main>
  );
}
