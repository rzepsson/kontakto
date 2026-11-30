import { inflateRawSync } from "node:zlib";
import Papa from "papaparse";
import readXlsxFile, { InvalidInputError } from "read-excel-file/universal";
import { IMPORT_LIMITS, type SheetRow } from "./mapping";

// Odczyt pliku z leadami na serwerze: .xlsx albo .csv → nagłówki i wiersze jako tekst.
// Wołają go tylko akcje importu (actions.ts), po sprawdzeniu, że pyta szef.
//
// Do .xlsx używamy read-excel-file w wariancie „universal”: rozpakowuje plik w pamięci przez fflate,
// bez wątków roboczych, które na Vercelu tylko by przeszkadzały.

/** Błąd pliku, który można pokazać użytkownikowi. */
export class ImportFileError extends Error {}

export type ImportSheet = {
  /** Nazwa arkusza (tylko .xlsx). */
  sheetName: string | null;
  headers: string[];
  /** Niepuste wiersze pod nagłówkiem. */
  rows: SheetRow[];
};

// Arkusz .xlsx to zip z plikami XML. 2 MB spakowanego pliku z 1000 wierszy rozpakowuje się zwykle
// do kilku MB; więcej oznacza coś podejrzanego (tzw. bomba zip), więc dalej nie czytamy.
const MAX_UNPACKED_BYTES = 25 * 1024 * 1024;

// Komórka dłuższa niż najdłuższe pole (notatka, 5000 znaków) i tak nie przejdzie walidacji,
// a obcięcie nie pozwala, by kilka ogromnych komórek rozdęło odpowiedź do przeglądarki.
const MAX_CELL_LENGTH = 5001;

export async function readImportFile(file: File): Promise<ImportSheet> {
  if (file.size === 0) throw new ImportFileError("Plik jest pusty.");
  if (file.size > IMPORT_LIMITS.maxFileBytes) {
    throw new ImportFileError("Plik jest większy niż 2 MB. Podziel go na mniejsze części.");
  }

  const extension = file.name.toLowerCase().split(".").pop();
  const bytes = new Uint8Array(await file.arrayBuffer());

  let table: string[][];
  let sheetName: string | null = null;
  if (extension === "xlsx") {
    ({ table, sheetName } = await readXlsx(bytes));
  } else if (extension === "csv") {
    table = readCsv(bytes);
  } else if (extension === "xls") {
    throw new ImportFileError("Stary format .xls nie jest obsługiwany. Zapisz plik w Excelu jako .xlsx albo CSV.");
  } else {
    throw new ImportFileError("Obsługujemy pliki .xlsx i .csv.");
  }

  return toSheet(table, sheetName);
}

async function readXlsx(bytes: Uint8Array): Promise<{ table: string[][]; sheetName: string }> {
  // Sygnatura zip na początku pliku; inaczej to np. CSV z rozszerzeniem .xlsx.
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b || bytes[2] !== 0x03 || bytes[3] !== 0x04) {
    throw new ImportFileError("Plik nie jest arkuszem .xlsx. Zapisz go w Excelu ponownie albo jako CSV.");
  }
  assertUnpackedSize(bytes, MAX_UNPACKED_BYTES);

  try {
    const [first] = await readXlsxFile(bytes.slice().buffer, { trim: true });
    if (!first) throw new ImportFileError("W pliku nie ma żadnego arkusza.");
    return { sheetName: first.sheet, table: first.data.map((row) => row.map(cellToText)) };
  } catch (error) {
    if (error instanceof ImportFileError) throw error;
    if (error instanceof InvalidInputError) {
      throw new ImportFileError("Nie udało się odczytać pliku .xlsx. Sprawdź, czy otwiera się w Excelu.");
    }
    throw error;
  }
}

function cellToText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "boolean") return value ? "TAK" : "NIE";
  return String(value).trim().slice(0, MAX_CELL_LENGTH);
}

/**
 * Sprawdza, ile zajmą rozpakowane pliki XML arkusza, zanim zrobi to biblioteka.
 * Czytamy spis treści zipa (central directory) tak samo jak fflate w read-excel-file i rozpakowujemy
 * każdy plik z limitem wyjścia. Nie ufamy deklarowanym rozmiarom, bo w spreparowanym pliku mogą kłamać.
 * Zip64 nie obsługujemy: arkusz mieszczący się w 2 MB go nie potrzebuje.
 */
export function assertUnpackedSize(bytes: Uint8Array, limit: number) {
  const invalid = () => new ImportFileError("Nie udało się odczytać pliku .xlsx. Sprawdź, czy otwiera się w Excelu.");
  const tooBig = () => new ImportFileError("Arkusz jest za duży do importu. Podziel go na mniejsze części.");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  // Rekord końca archiwum leży na końcu pliku, za nim może być tylko komentarz (do 64 KB).
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 0xffff); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      end = i;
      break;
    }
  }
  if (end === -1) throw invalid();

  const entries = view.getUint16(end + 10, true);
  let offset = view.getUint32(end + 16, true);
  let total = 0;

  for (let i = 0; i < entries; i++) {
    if (offset + 46 > bytes.length || view.getUint32(offset, true) !== 0x02014b50) throw invalid();
    const method = view.getUint16(offset + 10, true);
    const compressedSize = view.getUint32(offset + 20, true);
    const nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLength = view.getUint16(offset + 32, true);
    const localOffset = view.getUint32(offset + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(offset + 46, offset + 46 + nameLength));
    offset += 46 + nameLength + extraLength + commentLength;

    // Biblioteka czyta tylko pliki XML (obrazki i inne dodatki pomija), więc tylko je liczymy.
    if (!name.endsWith(".xml") && !name.endsWith(".xml.rels")) continue;
    if (compressedSize === 0xffffffff || localOffset + 30 > bytes.length) throw invalid();
    if (view.getUint32(localOffset, true) !== 0x04034b50) throw invalid();

    const start = localOffset + 30 + view.getUint16(localOffset + 26, true) + view.getUint16(localOffset + 28, true);
    const data = bytes.subarray(start, start + compressedSize);
    if (method === 0) {
      total += data.length;
    } else if (method === 8) {
      try {
        total += inflateRawSync(data, { maxOutputLength: limit - total + 1 }).length;
      } catch (error) {
        if (error instanceof RangeError) throw tooBig();
        throw invalid();
      }
    } else {
      throw invalid();
    }
    if (total > limit) throw tooBig();
  }
}

function readCsv(bytes: Uint8Array): string[][] {
  // Excel w polskiej wersji zapisuje „CSV (rozdzielany przecinkami)” w Windows-1250 i ze średnikiem,
  // a „CSV UTF-8” w UTF-8. Jeśli plik nie jest poprawnym UTF-8, czytamy go jako Windows-1250.
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    text = new TextDecoder("windows-1250").decode(bytes);
  }

  // Separator (przecinek, średnik, tabulator) Papa Parse rozpoznaje sam. Błędy w stylu niedomkniętego
  // cudzysłowu pomijamy: wiersz i tak przejdzie walidację, a reszta pliku jest do użycia.
  const { data } = Papa.parse<string[]>(text, { skipEmptyLines: false });
  return data.map((row) => row.map((cell) => cell.trim().slice(0, MAX_CELL_LENGTH)));
}

/** Pierwszy niepusty wiersz to nagłówki, pod nim dane. Puste wiersze pomijamy, ale numeracja zostaje jak w pliku. */
function toSheet(table: string[][], sheetName: string | null): ImportSheet {
  const isEmpty = (row: string[]) => row.every((cell) => !cell);
  const headerIndex = table.findIndex((row) => !isEmpty(row));
  if (headerIndex === -1) throw new ImportFileError("Plik jest pusty.");

  const rows: SheetRow[] = [];
  let width = lastFilled(table[headerIndex]);
  for (let i = headerIndex + 1; i < table.length; i++) {
    if (isEmpty(table[i])) continue;
    rows.push({ number: i + 1, cells: table[i] });
    width = Math.max(width, lastFilled(table[i]));
  }

  if (rows.length === 0) throw new ImportFileError("Pod nagłówkami nie ma żadnych wierszy.");
  if (rows.length > IMPORT_LIMITS.maxRows) {
    throw new ImportFileError(
      `Plik ma ${rows.length} wierszy, a jednorazowo można zaimportować ${IMPORT_LIMITS.maxRows}. Podziel go na mniejsze części.`,
    );
  }
  if (width > IMPORT_LIMITS.maxColumns) {
    throw new ImportFileError(`Plik ma ${width} kolumn, a obsługujemy najwyżej ${IMPORT_LIMITS.maxColumns}.`);
  }

  // Wszystkie wiersze tej samej szerokości, bez pustych kolumn na końcu.
  const pad = (row: string[]) => Array.from({ length: width }, (_, index) => row[index] ?? "");
  return {
    sheetName,
    headers: pad(table[headerIndex]),
    rows: rows.map((row) => ({ number: row.number, cells: pad(row.cells) })),
  };
}

function lastFilled(row: string[]) {
  for (let i = row.length - 1; i >= 0; i--) if (row[i]) return i + 1;
  return 0;
}
