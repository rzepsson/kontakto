import { Clock, LinkIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/brand/logo";
import { buttonClassName } from "@/components/ui/button";
import { getInviteByToken, type InviteLookup } from "@/lib/dal/invite";
import { AcceptForm } from "./accept-form";

export const metadata: Metadata = {
  title: "Zaproszenie do zespołu",
  // Link jest prywatny, nie ma czego indeksować.
  robots: { index: false },
};

export default function InvitePage({ params }: PageProps<"/zaproszenie/[token]">) {
  return (
    <main className="flex flex-1 justify-center bg-hover px-6 pt-24 pb-12 sm:items-center sm:pt-12">
      <div className="flex w-full max-w-100 flex-col gap-4">
        <Logo className="pb-3" />
        {/* Token jest w adresie, więc treść zależy od żądania. */}
        <Suspense fallback={<h1 className="text-h1">Zaproszenie do zespołu</h1>}>
          <InviteContent params={params} />
        </Suspense>
      </div>
    </main>
  );
}

async function InviteContent({ params }: Pick<PageProps<"/zaproszenie/[token]">, "params">) {
  const { token } = await params;
  const invite = await getInviteByToken(token);

  if (invite.status !== "valid") return <InviteUnavailable status={invite.status} />;

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <h1 className="text-h1">Dołącz do zespołu</h1>
        <p className="text-body text-fg-secondary">
          Ustaw hasło do konta <span className="font-medium text-fg">{invite.email}</span>. Potem od razu wejdziesz do CRM.
        </p>
      </div>
      <AcceptForm token={token} name={invite.name} email={invite.email} />
    </>
  );
}

const UNAVAILABLE: Record<Exclude<InviteLookup["status"], "valid">, { title: string; text: string }> = {
  expired: {
    title: "Link wygasł",
    text: "Zaproszenie jest ważne przez ograniczony czas. Poproś szefa zespołu o nowy link.",
  },
  used: {
    title: "Zaproszenie już wykorzystane",
    text: "Konto z tego zaproszenia jest już założone. Zaloguj się e-mailem i hasłem.",
  },
  not_found: {
    title: "Ten link nie działa",
    text: "Zaproszenie mogło zostać anulowane albo zastąpione nowym linkiem. Poproś szefa zespołu o aktualny.",
  },
};

function InviteUnavailable({ status }: { status: Exclude<InviteLookup["status"], "valid"> }) {
  const { title, text } = UNAVAILABLE[status];
  const Icon = status === "expired" ? Clock : LinkIcon;
  return (
    <div className="flex flex-col items-start gap-3">
      <span className="grid size-12 place-items-center rounded-lg bg-subtle text-fg-secondary">
        <Icon aria-hidden className="size-5" />
      </span>
      <h1 className="text-h1">{title}</h1>
      <p className="text-body text-fg-secondary">{text}</p>
      <Link href="/login" className={buttonClassName({ variant: "secondary", className: "mt-1" })}>
        Przejdź do logowania
      </Link>
    </div>
  );
}
