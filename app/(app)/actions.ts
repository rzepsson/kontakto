"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

// Akcje wspólne dla wszystkich stron po zalogowaniu (grupa tras `(app)`).

export async function signOutAction() {
  await auth.api.signOut({ headers: await headers() });
  redirect("/login");
}
