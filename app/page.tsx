import { redirect } from "next/navigation";

// Strona główna nie ma własnej treści. Niezalogowanych proxy.ts i tak odeśle na /login.
export default function Home() {
  redirect("/leady");
}
