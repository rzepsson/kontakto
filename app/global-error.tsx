"use client";

import { Inter } from "next/font/google";
import { ErrorState } from "@/components/error-state";
import "./globals.css";

// Ostatnia linia obrony: błąd w samym root layoucie. Zastępuje cały dokument, więc sam dokłada
// <html>, style i font. Root layout jest prosty, więc w praktyce to się nie powinno zdarzyć.
const inter = Inter({ variable: "--font-inter", subsets: ["latin", "latin-ext"] });

export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="pl" className={`${inter.variable} h-full`}>
      <body className="flex min-h-full flex-col bg-hover">
        <title>Błąd · Kontakto</title>
        <ErrorState error={error} retry={retry} home={{ href: "/", label: "Strona główna" }} className="flex-1" />
      </body>
    </html>
  );
}
