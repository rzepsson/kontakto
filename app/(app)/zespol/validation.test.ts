import { describe, expect, it } from "vitest";
import { parseInvite } from "./validation";

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

describe("parseInvite", () => {
  it("poprawne zaproszenie, e-mail małymi literami i bez spacji", () => {
    expect(parseInvite(form({ name: " Ola Przyszła ", email: " Ola.P@Example.com ", role: "rep" }))).toEqual({
      data: { name: "Ola Przyszła", email: "ola.p@example.com", role: "rep" },
    });
  });

  it("puste pola, każde z własnym komunikatem", () => {
    expect(parseInvite(form({ name: "", email: "", role: "" })).errors).toEqual({
      name: "Podaj imię i nazwisko.",
      email: "Podaj adres e-mail.",
      role: "Wybierz rolę.",
    });
  });

  it("zły e-mail i nieznana rola", () => {
    expect(parseInvite(form({ name: "Ola", email: "ola@", role: "admin" })).errors).toEqual({
      email: "Nieprawidłowy adres e-mail.",
      role: "Wybierz rolę.",
    });
  });
});
