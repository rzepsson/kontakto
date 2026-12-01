import { SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { buttonClassName } from "@/components/ui/button";
import { StateMessage } from "@/components/ui/state-message";

export const metadata: Metadata = {
  title: "Nie ma takiej strony",
};

// Adres, który nie pasuje do żadnej trasy. Niezalogowanego proxy.ts odsyła wcześniej na /login,
// więc tu trafia zwykle ktoś z sesją, z literówką w adresie albo ze starym linkiem.
export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center bg-hover px-6 py-12">
      <Logo />
      <StateMessage
        as="h1"
        icon={SearchX}
        title="Nie ma takiej strony"
        className="py-10"
        action={
          <Link href="/dashboard" className={buttonClassName({ variant: "secondary" })}>
            Przejdź do dashboardu
          </Link>
        }
      >
        Adres mógł się zmienić albo ma literówkę.
      </StateMessage>
    </main>
  );
}
