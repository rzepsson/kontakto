import { MobileNav } from "./mobile-nav";
import { Sidebar } from "./sidebar";

// Wspólny szkielet stron po zalogowaniu. Celowo nie czyta tu sesji: layout czekałby wtedy
// na bazę przed pokazaniem czegokolwiek. Sesję sprawdzają komponenty w <Suspense> niżej.
// Na telefonie (poniżej md) zamiast sidebara jest dolny pasek zakładek, stąd kolumna zamiast wiersza.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-dvh flex-col md:flex-row">
      <Sidebar />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">{children}</div>
      <MobileNav />
    </div>
  );
}
