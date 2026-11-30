import { describe, expect, it } from "vitest";
import { describeActivity } from "./activity-text";

const now = new Date("2026-11-30T11:00:00Z");
const kasia = { name: "Kasia Testowa" };

describe("describeActivity", () => {
  it("utworzenie z formularza bez autora, z informacją o zgodzie", () => {
    expect(describeActivity({ type: "created", data: { source: "form", consent: true }, actor: null }, now)).toBe(
      "Lead utworzony z formularza na stronie (zgoda RODO zapisana)",
    );
  });

  it("utworzenie przez osobę podaje, kto dodał", () => {
    expect(
      describeActivity({ type: "created", data: { source: "phone", consent: false }, actor: { name: "Ewa Demo" } }, now),
    ).toBe("Lead dodany po telefonie: Ewa Demo");
  });

  it("import podaje nazwę pliku, jeśli ją znamy", () => {
    const data = { source: "import", consent: false, fileName: "leady_listopad.xlsx" } as const;
    expect(describeActivity({ type: "created", data, actor: { name: "Ewa Demo" } }, now)).toBe(
      "Lead zaimportowany z pliku leady_listopad.xlsx: Ewa Demo",
    );
    expect(describeActivity({ type: "created", data: { source: "import", consent: false }, actor: null }, now)).toBe(
      "Lead zaimportowany z Excela",
    );
  });

  it("zmiana statusu i przypisania", () => {
    expect(describeActivity({ type: "status_changed", data: { from: "new", to: "contact" }, actor: kasia }, now)).toBe(
      "Kasia Testowa: status Nowy → Kontakt",
    );
    expect(
      describeActivity({ type: "owner_changed", data: { ownerName: "Adam Próbny" }, actor: { name: "Ewa Demo" } }, now),
    ).toBe("Ewa Demo: nowy handlowiec Adam Próbny");
    expect(describeActivity({ type: "owner_changed", data: { ownerName: null }, actor: kasia }, now)).toBe(
      "Kasia Testowa: lead wrócił do puli nieprzypisanych",
    );
  });

  it("przekazanie leada po dezaktywacji konta handlowca", () => {
    const ewa = { name: "Ewa Demo" };
    expect(
      describeActivity(
        { type: "owner_changed", data: { ownerName: "Kasia Testowa", deactivatedOwner: "Bartek Wzorcowy" }, actor: ewa },
        now,
      ),
    ).toBe("Ewa Demo: nowy handlowiec Kasia Testowa (konto Bartek Wzorcowy dezaktywowane)");
    expect(
      describeActivity({ type: "owner_changed", data: { ownerName: null, deactivatedOwner: "Bartek Wzorcowy" }, actor: ewa }, now),
    ).toBe("Ewa Demo: lead wrócił do puli nieprzypisanych (konto Bartek Wzorcowy dezaktywowane)");
  });

  it("termin kontaktu jako data, bez „jutro”, bo historia ma znaczyć to samo za tydzień", () => {
    expect(
      describeActivity({ type: "next_contact_set", data: { at: "2026-11-28T09:30:00.000Z" }, actor: kasia }, now),
    ).toBe("Kasia Testowa: następny kontakt 28.11, 10:30");
  });

  it("usunięte konto autora", () => {
    expect(describeActivity({ type: "next_contact_set", data: { at: null }, actor: null }, now)).toBe(
      "Usunięte konto: termin kontaktu usunięty",
    );
  });
});
