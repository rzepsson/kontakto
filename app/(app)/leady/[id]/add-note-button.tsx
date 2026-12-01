"use client";

import { MessageSquare } from "lucide-react";
import { buttonClassName } from "@/components/ui/button";

/**
 * „Dodaj notatkę” w dolnym pasku karty na telefonie (Figma: M03). Nie otwiera osobnego okna,
 * tylko przewija do pola notatki nad historią i ustawia w nim kursor, więc klawiatura od razu się pokazuje.
 */
export function AddNoteButton({ className }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={() => {
        const field = document.getElementById("note-body");
        if (!field) return;
        field.scrollIntoView({ block: "center", behavior: "smooth" });
        field.focus({ preventScroll: true });
      }}
      className={buttonClassName({ className })}
    >
      <MessageSquare aria-hidden />
      Dodaj notatkę
    </button>
  );
}
