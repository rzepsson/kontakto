import { describe, expect, it } from "vitest";
import { parseCredentials } from "./credentials";

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

describe("parseCredentials", () => {
  it("przyjmuje poprawne dane i obcina spacje wokół e-maila", () => {
    const result = parseCredentials(form({ email: "  ewa@firma.pl ", password: "tajne123" }));
    expect(result).toEqual({ data: { email: "ewa@firma.pl", password: "tajne123" } });
  });

  it("przy pustym formularzu zgłasza oba pola", () => {
    const result = parseCredentials(new FormData());
    expect(result.errors).toEqual({ email: "Podaj adres e-mail.", password: "Podaj hasło." });
  });

  it("dla pustego e-maila pokazuje tylko jeden komunikat", () => {
    const result = parseCredentials(form({ email: "", password: "x" }));
    expect(result.errors).toEqual({ email: "Podaj adres e-mail." });
  });

  it("odrzuca e-mail w złym formacie", () => {
    const result = parseCredentials(form({ email: "ewa@", password: "x" }));
    expect(result.errors).toEqual({ email: "Nieprawidłowy adres e-mail." });
  });
});
