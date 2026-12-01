"use client";

import { ErrorState } from "@/components/error-state";

// Błąd w treści strony po zalogowaniu. Plik leży w (app), więc sidebar zostaje na miejscu
// i można z niego przejść gdzie indziej, dlatego jak w S03 jest tylko „Spróbuj ponownie”.
export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="flex min-h-0 flex-1 flex-col">
      <ErrorState error={error} retry={retry} className="flex-1" />
    </main>
  );
}
