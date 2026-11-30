import { describe, expect, it } from "vitest";
import { firstName, parseQuoteRequest, quoteValues } from "./validation";

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

const valid = { name: " Jan Testowy ", phone: "500 000 100", email: "", city: "", interest: "", consent: "on" };

describe("parseQuoteRequest", () => {
  it("wystarczą imię, telefon i zgoda; puste pola opcjonalne znikają", () => {
    expect(parseQuoteRequest(form(valid))).toEqual({
      data: { name: "Jan Testowy", phone: "500 000 100", email: undefined, city: undefined, interest: undefined },
    });
  });

  it("przyjmuje wszystkie pola", () => {
    const result = parseQuoteRequest(
      form({ ...valid, email: "jan.t@example.com", city: "Wrocław", interest: "Pompa ciepła" }),
    );
    expect(result.data).toMatchObject({ email: "jan.t@example.com", city: "Wrocław", interest: "Pompa ciepła" });
  });

  it("bez zgody RODO nie wysyła", () => {
    expect(parseQuoteRequest(form({ ...valid, consent: "" })).errors).toEqual({
      consent: "Bez tej zgody nie możemy oddzwonić.",
    });
    // Brak pola w ogóle (checkbox niezaznaczony) to to samo.
    const withoutConsent = form(valid);
    withoutConsent.delete("consent");
    expect(parseQuoteRequest(withoutConsent).errors).toHaveProperty("consent");
  });

  it("zgłasza błędy pól tymi samymi komunikatami co panel „Nowy lead”", () => {
    expect(parseQuoteRequest(form({ ...valid, name: "", phone: "500 00", email: "jan@" })).errors).toEqual({
      name: "Podaj imię i nazwisko.",
      phone: "Numer powinien mieć od 9 do 15 cyfr.",
      email: "Nieprawidłowy adres e-mail.",
    });
  });

  it("ma twarde limity długości", () => {
    const errors = parseQuoteRequest(
      form({
        ...valid,
        name: "A".repeat(121),
        phone: `500000100${" ".repeat(30)}`,
        email: `${"a".repeat(250)}@example.com`,
        city: "W".repeat(101),
      }),
    ).errors;
    expect(Object.keys(errors ?? {}).sort()).toEqual(["city", "email", "name", "phone"]);
    expect(errors?.phone).toBe("Numer jest za długi.");
  });

  it("odrzuca zainteresowanie spoza listy (np. podmienione w narzędziach przeglądarki)", () => {
    expect(parseQuoteRequest(form({ ...valid, interest: "PV + magazyn" })).errors).toEqual({
      interest: "Wybierz jedną z opcji.",
    });
  });
});

describe("quoteValues", () => {
  it("odsyła tylko wpisane pola i przycina długie wartości", () => {
    const values = quoteValues(form({ ...valid, city: "x".repeat(1000), website: "spam" }));
    expect(values).toEqual({ name: " Jan Testowy ", phone: "500 000 100", city: "x".repeat(300), consent: "on" });
  });
});

describe("firstName", () => {
  it("bierze pierwsze słowo", () => {
    expect(firstName("  Jan  Testowy ")).toBe("Jan");
    expect(firstName("Anna")).toBe("Anna");
  });
});
