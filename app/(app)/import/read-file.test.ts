import { readFileSync } from "node:fs";
import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { suggestMapping, validateRows } from "./mapping";
import { assertUnpackedSize, ImportFileError, readImportFile } from "./read-file";

const file = (content: BlobPart, name: string) => new File([content], name);

describe("readImportFile: xlsx", () => {
  // Ten sam plik, który szef może pobrać z ekranu importu.
  const sample = readFileSync(new URL("../../../public/przyklad-importu.xlsx", import.meta.url));

  it("czyta pierwszy arkusz: nagłówki, wiersze z numerami z Excela, liczby jako tekst", async () => {
    const sheet = await readImportFile(file(sample, "przyklad-importu.xlsx"));
    expect(sheet.sheetName).toBe("Leady");
    expect(sheet.headers).toEqual(["Imię i nazwisko", "Tel.", "Mail", "Miasto", "Czego dotyczy", "Status", "Uwagi", ""]);
    expect(sheet.rows).toHaveLength(18);
    expect(sheet.rows[0]).toEqual({
      number: 2,
      cells: ["Jan Testowy", "500 000 001", "jan.t@example.com", "Wrocław", "PV", "nowy", "dzwonić po 16", "x"],
    });
    // Telefon wpisany w Excelu jako liczba.
    expect(sheet.rows[3].cells[1]).toBe("600200302");
  });

  it("przykładowy plik pokazuje wszystkie przypadki: poprawne, błędne i powtórzony numer", async () => {
    const sheet = await readImportFile(file(sample, "przyklad-importu.xlsx"));
    const { valid, invalidRows } = validateRows(sheet.rows, suggestMapping(sheet.headers));
    expect(valid).toHaveLength(15);
    expect(invalidRows).toBe(3);
  });

  it("odrzuca plik, który tylko udaje .xlsx, i stary format .xls", async () => {
    await expect(readImportFile(file("Imię;Telefon", "leady.xlsx"))).rejects.toThrow(ImportFileError);
    await expect(readImportFile(file("x", "leady.xls"))).rejects.toThrow("Stary format .xls");
    await expect(readImportFile(file("x", "leady.pdf"))).rejects.toThrow("Obsługujemy pliki .xlsx i .csv.");
  });
});

describe("readImportFile: csv", () => {
  it("czyta średniki z polskiego Excela i pomija puste wiersze, zachowując numerację", async () => {
    const csv = "Imię i nazwisko;Telefon;Miasto\r\nJan Testowy;500 000 001;Wrocław\r\n;;\r\n\"Kowal; Anna\";600 100 200;\r\n";
    const sheet = await readImportFile(file(csv, "leady.csv"));
    expect(sheet.headers).toEqual(["Imię i nazwisko", "Telefon", "Miasto"]);
    expect(sheet.rows).toEqual([
      { number: 2, cells: ["Jan Testowy", "500 000 001", "Wrocław"] },
      { number: 4, cells: ["Kowal; Anna", "600 100 200", ""] },
    ]);
  });

  it("rozpoznaje Windows-1250, w którym Excel zapisuje zwykły CSV", async () => {
    // „Miasto,Łódź” w Windows-1250: Ł = A3, ó = F3, ź = 9F.
    const bytes = new Uint8Array([...Buffer.from("Miasto\r\n"), 0xa3, 0xf3, 0x64, 0x9f]);
    const sheet = await readImportFile(file(bytes, "leady.csv"));
    expect(sheet.rows[0].cells).toEqual(["Łódź"]);
  });

  it("zgłasza pusty plik, brak danych i za dużo wierszy", async () => {
    await expect(readImportFile(file("", "leady.csv"))).rejects.toThrow("Plik jest pusty.");
    await expect(readImportFile(file("\r\n,,\r\n", "leady.csv"))).rejects.toThrow("Plik jest pusty.");
    await expect(readImportFile(file("Telefon\r\n", "leady.csv"))).rejects.toThrow("Pod nagłówkami nie ma żadnych wierszy.");
    const many = "Telefon\n" + "500000001\n".repeat(1001);
    await expect(readImportFile(file(many, "leady.csv"))).rejects.toThrow("Plik ma 1001 wierszy");
  });
});

describe("assertUnpackedSize", () => {
  // Najprostszy zip z jednym plikiem, żeby sprawdzić ochronę przed „bombą zip”.
  function zipWith(name: string, content: Uint8Array, declaredSize = content.length) {
    const data = deflateRawSync(content);
    const nameBytes = Buffer.from(name);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(declaredSize, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(declaredSize, 24);
    central.writeUInt16LE(nameBytes.length, 28);
    const centralOffset = local.length + nameBytes.length + data.length;
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt16LE(1, 8);
    end.writeUInt16LE(1, 10);
    end.writeUInt32LE(central.length + nameBytes.length, 12);
    end.writeUInt32LE(centralOffset, 16);
    return new Uint8Array(Buffer.concat([local, nameBytes, data, central, nameBytes, end]));
  }

  it("przepuszcza mały arkusz", () => {
    expect(() => assertUnpackedSize(zipWith("xl/worksheets/sheet1.xml", new Uint8Array(1000)), 10_000)).not.toThrow();
  });

  it("zatrzymuje plik, który po rozpakowaniu przekracza limit, nawet gdy deklaruje mały rozmiar", () => {
    const bomb = zipWith("xl/worksheets/sheet1.xml", new Uint8Array(5_000_000), 100);
    expect(bomb.length).toBeLessThan(10_000);
    expect(() => assertUnpackedSize(bomb, 1_000_000)).toThrow("Arkusz jest za duży");
  });

  it("nie liczy plików, których biblioteka nie czyta (np. obrazków)", () => {
    expect(() => assertUnpackedSize(zipWith("xl/media/image1.png", new Uint8Array(5_000_000)), 1_000_000)).not.toThrow();
  });
});
