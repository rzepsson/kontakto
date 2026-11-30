import { Clock, LinkIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/brand/logo";
import { buttonClassName } from "@/components/ui/button";
import { getPasswordResetByToken, type PasswordResetLookup } from "@/lib/dal/password-reset";
import { NewPasswordForm } from "./new-password-form";

export const metadata: Metadata = {
  title: "Nowe hasło",
  // Link jest prywatny, nie ma czego indeksować.
  robots: { index: false },
};

export default function NewPasswordPage({ params }: PageProps<"/nowe-haslo/[token]">) {
  return (
    <main className="flex flex-1 justify-center bg-hover px-6 pt-24 pb-12 sm:items-center sm:pt-12">
      <div className="flex w-full max-w-100 flex-col gap-4">
        <Logo className="pb-3" />
        {/* Token jest w adresie, więc treść zależy od żądania. */}
        <Suspense fallback={<h1 className="text-h1">Nowe hasło</h1>}>
          <NewPasswordContent params={params} />
        </Suspense>
      </div>
    </main>
  );
}

async function NewPasswordContent({ params }: Pick<PageProps<"/nowe-haslo/[token]">, "params">) {
  const { token } = await params;
  const reset = await getPasswordResetByToken(token);

  if (reset.status !== "valid") return <LinkUnavailable status={reset.status} />;

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <h1 className="text-h1">Ustaw nowe hasło</h1>
        <p className="text-body text-fg-secondary">
          Dla konta <span className="font-medium text-fg">{reset.email}</span>. Po zapisaniu od razu wejdziesz do CRM, a inne
          zalogowane urządzenia zostaną wylogowane.
        </p>
      </div>
      <NewPasswordForm token={token} email={reset.email} />
    </>
  );
}

const UNAVAILABLE: Record<Exclude<PasswordResetLookup["status"], "valid">, { title: string; text: string }> = {
  expired: {
    title: "Link wygasł",
    text: "Link do zmiany hasła jest ważny przez ograniczony czas. Poproś szefa zespołu o nowy.",
  },
  used: {
    title: "Link już wykorzystany",
    text: "Hasło z tego linku jest już ustawione. Zaloguj się nim albo poproś szefa zespołu o nowy link.",
  },
  not_found: {
    title: "Ten link nie działa",
    text: "Mógł zostać zastąpiony nowym linkiem. Poproś szefa zespołu o aktualny.",
  },
};

function LinkUnavailable({ status }: { status: Exclude<PasswordResetLookup["status"], "valid"> }) {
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
