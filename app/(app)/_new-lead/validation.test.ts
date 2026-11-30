import { describe, expect, it } from "vitest";
import { phoneKey } from "@/lib/leads";
import { parseNewLead } from "./validation";

// Poniedziałek 30 listopada 2026, 12:00 czasu polskiego.
const now = new Date("2026-11-30T11:00:00Z");

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries({ ownerId: "", nextContactAt: "", ...fields })) data.set(key, value);
  return data;
}

describe("parseNewLead", () => {
  it("wystarczą imię, nazwisko i telefon; puste pola opcjonalne znikają", () => {
    const result = parseNewLead(form({ name: " Anna Przykładowa ", phone: "500 000 002", email: "", city: "", interest: "", note: "" }), now);
    expect(result).toEqual({
      data: {
        name: "Anna Przykładowa",
        phone: "500 000 002",
        email: undefined,
        city: undefined,
        interest: undefined,
        ownerId: null,
        note: undefined,
        nextContactAt: undefined,
      },
    });
  });

  it("zgłasza brakujące wymagane pola", () => {
    expect(parseNewLead(form({ name: "", phone: "" }), now).errors).toEqual({
      name: "Podaj imię i nazwisko.",
      phone: "Podaj numer telefonu.",
    });
  });

  it("sprawdza telefon i e-mail", () => {
    expect(parseNewLead(form({ name: "Jan", phone: "500 00", email: "jan@" }), now).errors).toEqual({
      phone: "Numer powinien mieć od 9 do 15 cyfr.",
      email: "Nieprawidłowy adres e-mail.",
    });
    expect(parseNewLead(form({ name: "Jan", phone: "500 000 abc" }), now).errors?.phone).toBe(
      "Numer może zawierać tylko cyfry, spacje, +, - i nawiasy.",
    );
    expect(parseNewLead(form({ name: "Jan", phone: "+48 (500) 000-002" }), now).data?.phone).toBe("+48 (500) 000-002");
  });

  it("przyjmuje tylko znane zainteresowania", () => {
    expect(parseNewLead(form({ name: "Jan", phone: "500000002", interest: "Pompa ciepła" }), now).data?.interest).toBe(
      "Pompa ciepła",
    );
    expect(parseNewLead(form({ name: "Jan", phone: "500000002", interest: "Rakieta" }), now).errors?.interest).toBeDefined();
  });

  it("termin następnego kontaktu nie może być w przeszłości", () => {
    expect(parseNewLead(form({ name: "Jan", phone: "500000002", nextContactAt: "2026-11-30T15:00" }), now).data?.nextContactAt).toEqual(
      new Date("2026-11-30T14:00:00Z"),
    );
    expect(parseNewLead(form({ name: "Jan", phone: "500000002", nextContactAt: "2026-11-29T15:00" }), now).errors).toEqual({
      nextContactAt: "Termin nie może być w przeszłości.",
    });
  });
});

describe("phoneKey", () => {
  it("ten sam numer w różnych zapisach daje ten sam klucz", () => {
    expect(phoneKey("500 000 002")).toBe("500000002");
    expect(phoneKey("+48 500-000-002")).toBe("500000002");
    expect(phoneKey("0048500000002")).toBe("500000002");
  });
});
