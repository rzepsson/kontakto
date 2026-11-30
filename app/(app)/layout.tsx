import { Sidebar } from "./sidebar";

// Wspólny szkielet stron po zalogowaniu. Celowo nie czyta tu sesji: layout czekałby wtedy
// na bazę przed pokazaniem czegokolwiek. Sesję sprawdzają komponenty w <Suspense> niżej.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-dvh">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </div>
  );
}
