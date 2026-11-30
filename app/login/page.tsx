import type { Metadata } from "next";
import { Logo } from "@/components/brand/logo";
import { DemoLogin, LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Logowanie",
};

export default function LoginPage() {
  return (
    <main className="flex flex-1 justify-center bg-hover px-6 pt-24 pb-12 sm:items-center sm:pt-12">
      <div className="flex w-full max-w-100 flex-col gap-4">
        <Logo className="pb-3" />
        <h1 className="text-h1">Zaloguj się</h1>
        <LoginForm />
        {/* Przyciski demo tylko na wdrożeniu demonstracyjnym, tym samym, na którym działa reset danych. */}
        {process.env.DEMO_MODE === "true" && <DemoLogin />}
      </div>
    </main>
  );
}
