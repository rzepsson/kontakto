import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

// Bez DATABASE_URL nie rzucamy błędu od razu, bo `next build` importuje ten plik także tam,
// gdzie bazy nie ma (np. w CI). postgres.js łączy się dopiero przy pierwszym zapytaniu,
// a wtedy nazwa użytkownika w adresie podpowie, czego brakuje.
const connectionString = process.env.DATABASE_URL ?? "postgres://brak-database-url@localhost:5432/kontakto";

// W dev hot reload wykonuje ten moduł wielokrotnie. Trzymamy klienta w globalThis,
// żeby nie otwierać przy każdej zmianie nowej puli połączeń.
const globalForDb = globalThis as unknown as { pgClient?: ReturnType<typeof postgres> };
const client = globalForDb.pgClient ?? postgres(connectionString, { max: 10 });
if (process.env.NODE_ENV !== "production") globalForDb.pgClient = client;

export const db = drizzle(client, { schema });
