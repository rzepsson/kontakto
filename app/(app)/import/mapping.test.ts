import { describe, expect, it } from "vitest";
import {
  columnLetter,
  columnMappingSchema,
  columnTitle,
  describeErrors,
  findFileDuplicates,
  mappingProblem,
  matchedStatusValues,
  normalizeInterest,
  parseStatus,
  rowsToImport,
  suggestMapping,
  validateRow,
  validateRows,
  type ColumnMapping,
  type SheetRow,
} from "./mapping";

// Nagłówki jak w przykładzie z Figmy (D05).
const headers = ["Imię i nazwisko", "Tel.", "Mail", "Miasto", "Czego dotyczy", "Status", "Uwagi", ""];
const mapping: ColumnMapping = ["name", "phone", "email", "city", "interest", "status", "note", null];

const row = (number: number, cells: string[]): SheetRow => ({ number, cells });

describe("suggestMapping", () => {
  it("rozpoznaje typowe nagłówki bez względu na wielkość liter, ogonki i kropki", () => {
    expect(suggestMapping(headers)).toEqual(mapping);
    expect(suggestMapping(["TELEFON", "e-mail", "Miejscowość", "Nazwisko"])).toEqual(["phone", "email", "city", "name"]);
  });

  it("każde pole przypisuje tylko raz, nieznane kolumny pomija", () => {
    expect(suggestMapping(["Telefon", "Tel", "Kolor oczu"])).toEqual(["phone", null, null]);
  });
});

describe("kolumny", () => {
  it("nazywa kolumny literami jak Excel", () => {
    expect([0, 7, 25, 26, 27, 701, 702].map(columnLetter)).toEqual(["A", "H", "Z", "AA", "AB", "ZZ", "AAA"]);
    expect(columnTitle(headers, 7)).toBe("Kolumna H");
    expect(columnTitle(headers, 1)).toBe("Tel.");
  });

  it("wymaga kolumn z imieniem i nazwiskiem oraz telefonem", () => {
    expect(mappingProblem(mapping)).toBeNull();
    expect(mappingProblem(["name", null])).toBe("Wskaż kolumnę z polem „Telefon”.");
    expect(mappingProblem([null])).toBe("Wskaż kolumnę z polem „Imię i nazwisko” i „Telefon”.");
  });

  it("serwer odrzuca mapowanie z powtórzonym polem albo nieznaną wartością", () => {
    expect(columnMappingSchema.safeParse(mapping).success).toBe(true);
    expect(columnMappingSchema.safeParse(["phone", "phone"]).success).toBe(false);
    expect(columnMappingSchema.safeParse(["owner"]).success).toBe(false);
  });
});

describe("wartości", () => {
  it("dopasowuje statusy z cudzych arkuszy, pusty to nowy", () => {
    expect(parseStatus("")).toBe("new");
    expect(parseStatus("nowy")).toBe("new");
    expect(parseStatus("W trakcie")).toBe("contact");
    expect(parseStatus("oferta wysłana")).toBe("offer");
    expect(parseStatus("Umowa")).toBe("won");
    expect(parseStatus("zgubiony w lesie")).toBeUndefined();
  });

  it("liczy dopasowane wartości statusu", () => {
    const rows = [row(2, ["nowy"]), row(3, ["Nowy"]), row(4, ["w trakcie"]), row(5, ["???"]), row(6, [""])];
    expect(matchedStatusValues(rows, 0)).toBe(2);
  });

  it("zamienia skróty zainteresowania na nazwy z listy, resztę zostawia", () => {
    expect(normalizeInterest("PV")).toBe("Fotowoltaika");
    expect(normalizeInterest("pompa")).toBe("Pompa ciepła");
    expect(normalizeInterest("PV+magazyn")).toBe("PV + magazyn");
    expect(normalizeInterest(" Fotowoltaika 8 kWp ")).toBe("Fotowoltaika 8 kWp");
    expect(normalizeInterest("  ")).toBeUndefined();
  });
});

describe("validateRow", () => {
  it("składa lead z wiersza, pomijając kolumny bez pola", () => {
    const result = validateRow(
      row(2, ["Jan Testowy", "500 000 001", "jan.t@example.com", "Wrocław", "PV", "w trakcie", "dzwonić po 16", "x"]),
      mapping,
    );
    expect(result).toEqual({
      lead: {
        name: "Jan Testowy",
        phone: "500 000 001",
        email: "jan.t@example.com",
        city: "Wrocław",
        interest: "Fotowoltaika",
        status: "contact",
        note: "dzwonić po 16",
      },
    });
  });

  it("stosuje te same reguły co formularz „Nowy lead”", () => {
    const result = validateRow(row(7, ["J", "", "jan@", "", "", "", "", ""]), mapping);
    expect(result.errors).toEqual([
      { row: 7, field: "name", message: "Podaj imię i nazwisko." },
      { row: 7, field: "phone", message: "Podaj numer telefonu." },
      { row: 7, field: "email", message: "Nieprawidłowy adres e-mail." },
    ]);
    expect(validateRow(row(8, ["Jan Testowy", "500 00"]), mapping).errors?.[0].message).toBe(
      "Numer powinien mieć od 9 do 15 cyfr.",
    );
  });

  it("nieznany status to błąd wiersza", () => {
    const result = validateRow(row(3, ["Jan Testowy", "500000001", "", "", "", "w zawieszeniu"]), mapping);
    expect(result.errors).toEqual([
      expect.objectContaining({ field: "status", message: expect.stringContaining("Nieznany status „w zawieszeniu”") }),
    ]);
  });

  it("brakujące komórki na końcu wiersza traktuje jak puste", () => {
    expect(validateRow(row(2, ["Jan Testowy", "500000001"]), mapping).lead?.status).toBe("new");
  });
});

describe("duplikaty i wybór wierszy", () => {
  const rows = [
    row(2, ["Jan Testowy", "500 000 001"]),
    row(3, ["Anna Przykładowa", "+48 600 100 200"]),
    row(4, ["Anna P.", "600-100-200"]),
    row(5, ["Bez telefonu", ""]),
    row(6, ["Piotr Próbny", "600 100 300"]),
  ];
  const { valid, errors, invalidRows } = validateRows(rows, mapping);

  it("dzieli wiersze na poprawne i błędne", () => {
    expect(valid.map((item) => item.row)).toEqual([2, 3, 4, 6]);
    expect(valid[1].key).toBe("600100200");
    expect(invalidRows).toBe(1);
    expect(describeErrors(errors)).toBe("telefon (1)");
  });

  it("wykrywa powtórzony numer w pliku, także zapisany inaczej", () => {
    expect(findFileDuplicates(valid)).toEqual(new Map([[4, 3]]));
  });

  it("pomija duplikaty, chyba że zaznaczono „Dodaj mimo to”", () => {
    const inCrm = new Set(["500000001"]);
    expect(rowsToImport(valid, inCrm, new Set()).map((item) => item.row)).toEqual([3, 6]);
    expect(rowsToImport(valid, inCrm, new Set([2, 4])).map((item) => item.row)).toEqual([2, 3, 4, 6]);
  });
});
