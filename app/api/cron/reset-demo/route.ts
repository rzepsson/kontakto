import { isCronRequestAuthorized } from "@/lib/cron";
import { resetDemoData } from "@/lib/demo-reset";

// Reset danych demo, wywoływany raz na dobę przez Vercel Cron (vercel.json). Na co dzień dane wracają
// do stanu początkowego przy wejściu do demo (lib/demo-reset.ts), ten reset sprząta także bez odwiedzających.
// GET, bo tak woła Vercel Cron. Ścieżka /api jest pominięta w proxy.ts, więc logowanie tu nie obowiązuje,
// tylko sekret z nagłówka.

export async function GET(request: Request) {
  // Reset kasuje wszystkie leady, więc działa tylko tam, gdzie wprost włączono tryb demo.
  // Wdrożenie dla prawdziwej firmy nie ma DEMO_MODE i ten adres zwraca tam 404.
  if (process.env.DEMO_MODE !== "true") {
    return new Response("Not found", { status: 404 });
  }
  if (!isCronRequestAuthorized(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return Response.json({ error: "Brak autoryzacji." }, { status: 401 });
  }

  const startedAt = Date.now();
  try {
    const result = await resetDemoData();
    return Response.json({ ...result, durationMs: Date.now() - startedAt });
  } catch (error) {
    console.error("Reset demo nie powiódł się", error);
    return Response.json({ error: "Reset nie powiódł się." }, { status: 500 });
  }
}
