"use server";

import { refresh } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { canImport, findExistingPhones, importLeads, type ExistingLead, type ImportResult } from "@/lib/dal/import";
import { LeadChangeError } from "@/lib/dal/lead";
import {
  columnMappingSchema,
  findFileDuplicates,
  IMPORT_LIMITS,
  mappingProblem,
  suggestMapping,
  validateRows,
  type ColumnMapping,
} from "./mapping";
import { ImportFileError, readImportFile, type ImportSheet } from "./read-file";

// Import z Excela w trzech wywołaniach: odczyt pliku do podglądu, sprawdzenie numerów w CRM
// i zapis. Przy zapisie plik przychodzi jeszcze raz i serwer czyta go i sprawdza od nowa,
// więc nie ufamy niczemu, co policzyła przeglądarka. Uprawnienia sprawdza też DAL.

const NO_ACCESS = "Import leadów jest dostępny tylko dla szefa zespołu.";

export type ImportPreview = ImportSheet & { fileName: string; mapping: ColumnMapping };

export async function readImportFileAction(formData: FormData): Promise<{ preview: ImportPreview } | { error: string }> {
  if (!(await canImport())) return { error: NO_ACCESS };
  const file = formData.get("file");
  if (!(file instanceof File)) return { error: "Wybierz plik do importu." };

  try {
    const sheet = await readImportFile(file);
    return { preview: { ...sheet, fileName: cleanFileName(file.name), mapping: suggestMapping(sheet.headers) } };
  } catch (error) {
    if (error instanceof ImportFileError) return { error: error.message };
    console.error("Odczyt pliku importu nie powiódł się", error);
    return { error: "Nie udało się odczytać pliku. Sprawdź, czy otwiera się w Excelu." };
  }
}

// Klucze to ostatnie 9 cyfr numeru (phoneKey), a poprawny numer ma ich co najmniej 9.
const phoneKeysSchema = z.array(z.string().regex(/^\d{9}$/)).max(IMPORT_LIMITS.maxRows);

/** Które numery z pliku już są w CRM. Wołane przy podglądzie, gdy zmienia się kolumna z telefonem. */
export async function findDuplicatesAction(keys: string[]): Promise<{ existing: ExistingLead[] } | { error: string }> {
  const parsed = phoneKeysSchema.safeParse(keys);
  if (!parsed.success) return { error: "Nieprawidłowa lista numerów." };

  try {
    return { existing: await findExistingPhones([...new Set(parsed.data)]) };
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof LeadChangeError) return { error: error.message };
    console.error("Sprawdzanie duplikatów importu nie powiodło się", error);
    return { error: "Nie udało się sprawdzić duplikatów. Spróbuj ponownie." };
  }
}

const importRequestSchema = z.object({
  mapping: columnMappingSchema,
  addAnyway: z.array(z.int().positive()).max(IMPORT_LIMITS.maxRows),
  ownerId: z.string().max(100),
});

export async function importLeadsAction(formData: FormData): Promise<{ result: ImportResult } | { error: string }> {
  const file = formData.get("file");
  if (!(file instanceof File)) return { error: "Wybierz plik do importu." };

  let request: z.output<typeof importRequestSchema>;
  try {
    request = importRequestSchema.parse({
      mapping: JSON.parse(String(formData.get("mapping"))),
      addAnyway: JSON.parse(String(formData.get("addAnyway"))),
      ownerId: String(formData.get("ownerId") ?? ""),
    });
  } catch {
    return { error: "Nieprawidłowe dane importu. Odśwież stronę i spróbuj ponownie." };
  }

  try {
    if (!(await canImport())) return { error: NO_ACCESS };
    const sheet = await readImportFile(file);
    const mapping = fitMapping(request.mapping, sheet.headers.length);
    const problem = mappingProblem(mapping);
    if (problem) return { error: problem };

    const { valid, invalidRows } = validateRows(sheet.rows, mapping);
    // Powtórki numeru w samym pliku odsiewamy tutaj, numery już obecne w CRM sprawdza DAL w transakcji.
    const addAnyway = new Set(request.addAnyway);
    const fileDuplicates = findFileDuplicates(valid);
    const rows = valid.filter(({ row }) => !fileDuplicates.has(row) || addAnyway.has(row));

    const result = await importLeads({
      fileName: cleanFileName(file.name),
      rowCount: sheet.rows.length,
      skippedInvalid: invalidRows,
      skippedFileDuplicates: valid.length - rows.length,
      rows: rows.map(({ row, lead }) => ({ row, ...lead })),
      addAnyway,
      ownerId: request.ownerId || null,
    });

    // Nowe leady od razu w licznikach sidebara.
    refresh();
    return { result };
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof ImportFileError || error instanceof LeadChangeError) return { error: error.message };
    console.error("Import leadów nie powiódł się", error);
    return { error: "Nie udało się zaimportować leadów. Nic nie zostało zapisane, spróbuj ponownie." };
  }
}

/** Mapowanie z przeglądarki dopasowane do liczby kolumn w pliku (nadmiarowe kolumny = pominięte). */
function fitMapping(mapping: ColumnMapping, columns: number): ColumnMapping {
  return Array.from({ length: columns }, (_, index) => mapping[index] ?? null);
}

/** Sama nazwa pliku, bez ścieżki, którą podsyłają niektóre przeglądarki, i rozsądnej długości. */
function cleanFileName(name: string) {
  return (name.split(/[\\/]/).pop() || "plik").slice(0, 200);
}
