import { describe, expect, it } from "vitest";
import { parseNewPassword } from "./validation";

function form(password: string, confirm: string) {
  const data = new FormData();
  data.set("password", password);
  data.set("confirm", confirm);
  return data;
}

describe("parseNewPassword", () => {
  it("hasło bez zmian, także ze spacjami", () => {
    expect(parseNewPassword(form(" nowe hasło ", " nowe hasło "))).toEqual({ password: " nowe hasło " });
  });

  it("za krótkie hasło", () => {
    expect(parseNewPassword(form("krotkie", "krotkie")).errors).toEqual({ password: "Hasło musi mieć co najmniej 8 znaków." });
  });

  it("za długie hasło", () => {
    const long = "a".repeat(129);
    expect(parseNewPassword(form(long, long)).errors).toEqual({ password: "Hasło może mieć najwyżej 128 znaków." });
  });

  it("różne hasła to błąd przy powtórzeniu", () => {
    expect(parseNewPassword(form("dobre-haslo", "dobre-hasl0")).errors).toEqual({ confirm: "Hasła się różnią." });
  });
});
