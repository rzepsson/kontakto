"use client";

import { Check, Copy } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";

/**
 * Link do przekazania dalej (zaproszenie albo zmiana hasła) z przyciskiem „Kopiuj”. Pokazujemy go tylko raz,
 * zaraz po utworzeniu: w bazie jest jedynie skrót tokenu, więc później można już tylko utworzyć nowy.
 */
export function ShareLink({ path, label }: { path: string; label: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);
  // Komponent pojawia się dopiero po odpowiedzi akcji, czyli zawsze w przeglądarce, więc `window` jest dostępne.
  const url = `${window.location.origin}${path}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      // Bez dostępu do schowka (np. strona otwarta przez http) zaznaczamy link do ręcznego skopiowania.
      input.current?.select();
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor="share-link" className="text-label text-fg-secondary">
        {label}
      </label>
      <div className="flex gap-2">
        <input
          ref={input}
          id="share-link"
          readOnly
          value={url}
          onFocus={(event) => event.currentTarget.select()}
          className="h-9 min-w-0 flex-1 rounded-md border border-border-strong bg-hover px-3 text-small text-fg outline-none focus:border-border-focus focus:ring-3 focus:ring-brand/20"
        />
        <Button variant="secondary" onClick={copy} className="h-9">
          {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
          {copied ? "Skopiowano" : "Kopiuj"}
        </Button>
      </div>
      <p className="text-caption font-normal text-fg-muted">Działa tylko raz. Nowy link unieważnia ten.</p>
    </div>
  );
}
