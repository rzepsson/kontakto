import { describe, expect, it } from "vitest";
import { parseAcceptInvite } from "./validation";

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

describe("parseAcceptInvite", () => {
  it("poprawne dane: imię bez spacji na brzegach, hasło bez zmian", () => {
    expect(parseAcceptInvite(form({ name: " Ola Przyszła ", password: " tajne hasło ", confirm: " tajne hasło " }))).toEqual({
      data: { name: "Ola Przyszła", password: " tajne hasło " },
    });
  });

  it("za krótkie hasło", () => {
    expect(parseAcceptInvite(form({ name: "Ola", password: "1234567", confirm: "1234567" })).errors).toEqual({
      password: "Hasło musi mieć co najmniej 8 znaków.",
    });
  });

  it("różne hasła to błąd przy powtórzeniu", () => {
    expect(parseAcceptInvite(form({ name: "Ola", password: "dobre-haslo", confirm: "dobre-hasl0" })).errors).toEqual({
      confirm: "Hasła się różnią.",
    });
  });

  it("brak imienia", () => {
    expect(parseAcceptInvite(form({ name: "", password: "dobre-haslo", confirm: "dobre-haslo" })).errors).toEqual({
      name: "Podaj imię i nazwisko.",
    });
  });
});
