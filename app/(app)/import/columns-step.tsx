"use client";

import { ArrowLeft, ChevronRight, Eye, EyeOff, FileText } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { pluralPl } from "@/lib/dashboard";
import type { ImportPreview } from "./actions";
import {
  columnTitle,
  describeErrors,
  FIELD_LABEL,
  IMPORT_FIELDS,
  mappingProblem,
  matchedStatusValues,
  type ColumnMapping,
  type ImportField,
  type validateRows,
} from "./mapping";
import { Picker } from "./picker";

// Krok 2 kreatora, ekran D05 z Figmy: kolumny z pliku → pola w Kontakto, z podglądem wartości
// i podsumowaniem, które przelicza się od razu po każdej zmianie.

const SKIP = "skip";
const FIELD_OPTIONS = [
  { value: SKIP, label: "Pomiń kolumnę" },
  ...IMPORT_FIELDS.map((field) => ({ value: field, label: FIELD_LABEL[field] })),
];
/** Ile błędów pokazujemy na liście; reszta jako „i jeszcze N”. Przy 1000 wierszy lista byłaby nieczytelna. */
const ERRORS_SHOWN = 50;

export function ColumnsStep({
  preview,
  mapping,
  onMappingChange,
  checked,
  ready,
  duplicates,
  checkingDuplicates,
  duplicatesError,
  onBack,
  onNext,
}: {
  preview: ImportPreview;
  mapping: ColumnMapping;
  onMappingChange: (mapping: ColumnMapping) => void;
  checked: ReturnType<typeof validateRows>;
  ready: number;
  duplicates: number;
  checkingDuplicates: boolean;
  duplicatesError: string | null;
  onBack: () => void;
  onNext: () => void;
}) {
  const [showErrors, setShowErrors] = useState(false);
  const recognized = preview.mapping.filter(Boolean).length;
  const columns = preview.headers.length;
  const problem = mappingProblem(mapping);
  const statusColumn = mapping.indexOf("status");

  // Każde pole najwyżej raz: wybór pola zajętego przez inną kolumnę przenosi je tutaj.
  function assign(column: number, value: string) {
    const field = value === SKIP ? null : (value as ImportField);
    onMappingChange(mapping.map((current, index) => (index === column ? field : current === field ? null : current)));
  }

  return (
    <>
      <section className="flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <h2 className="text-h3">Dopasuj kolumny z pliku do pól w Kontakto</h2>
          <p className="text-small text-fg-secondary">
            Rozpoznano {recognized} z {columns} {pluralPl(columns, "kolumny", "kolumn", "kolumn")} po nagłówkach. Sprawdź i
            popraw, jeśli trzeba. Kolumny oznaczone „Pomiń” nie zostaną zaimportowane.
          </p>
        </div>

        <table className="w-full table-fixed border-separate border-spacing-0 overflow-hidden rounded-lg border border-border">
          <thead className="bg-hover text-left text-caption text-fg-secondary">
            <tr>
              <th scope="col" className="w-55 px-4 py-2 font-medium">
                Kolumna w pliku
              </th>
              <th scope="col" className="px-4 py-2 font-medium">
                Przykładowe wartości
              </th>
              <th scope="col" className="w-81 px-4 py-2 font-medium">
                Pole w Kontakto
              </th>
            </tr>
          </thead>
          <tbody>
            {preview.headers.map((_, column) => {
              const field = mapping[column] ?? null;
              const title = columnTitle(preview.headers, column);
              const statusMatches = field === "status" ? matchedStatusValues(preview.rows, column) : 0;
              return (
                <tr key={column}>
                  <th scope="row" className="border-t border-border px-4 py-2 text-left font-normal">
                    <span className="flex items-center gap-2">
                      <FileText aria-hidden className="size-4 shrink-0 text-fg-secondary" />
                      <span className="truncate text-body font-medium">{title}</span>
                    </span>
                  </th>
                  <td className="border-t border-border px-4 py-2">
                    <span className="flex items-center gap-3">
                      <span className="min-w-0 flex-1 truncate text-small text-fg-muted">{samples(preview, column)}</span>
                      <ChevronRight aria-hidden className="size-4 shrink-0 text-fg-secondary" />
                    </span>
                  </td>
                  <td className="border-t border-border px-4 py-2">
                    <Picker
                      label={`Pole w Kontakto dla kolumny ${title}`}
                      value={field ?? SKIP}
                      onValueChange={(value) => assign(column, value)}
                      options={FIELD_OPTIONS}
                      muted={!field}
                      hint={
                        field === "status" && statusMatches > 0
                          ? `${statusMatches} ${pluralPl(statusMatches, "wartość dopasowana", "wartości dopasowane", "wartości dopasowanych")}`
                          : undefined
                      }
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="flex items-center gap-4 rounded-lg bg-hover px-4 py-2.5 text-label">
          <p className="flex min-h-7 flex-1 flex-wrap items-center gap-x-6 gap-y-1" aria-live="polite">
            {problem ? (
              <span className="text-fg-danger">{problem}</span>
            ) : (
              <>
                <span className="text-fg-brand">
                  {ready} {pluralPl(ready, "gotowy", "gotowe", "gotowych")} do importu
                </span>
                {checkingDuplicates ? (
                  <span className="text-fg-muted">Sprawdzam duplikaty…</span>
                ) : duplicatesError ? (
                  <span className="text-fg-danger">{duplicatesError}</span>
                ) : (
                  duplicates > 0 && (
                    <span className="text-fg-accent">
                      {duplicates} {pluralPl(duplicates, "możliwy duplikat", "możliwe duplikaty", "możliwych duplikatów")} (następny
                      krok)
                    </span>
                  )
                )}
                {checked.invalidRows > 0 && (
                  <span className="text-fg-danger">
                    {/* Liczba wierszy, a w nawiasach liczby błędów w polach (wiersz może mieć kilka). */}
                    {checked.invalidRows} {pluralPl(checked.invalidRows, "błąd", "błędy", "błędów")}:{" "}
                    {describeErrors(checked.errors)}
                  </span>
                )}
              </>
            )}
          </p>
          {!problem && checked.errors.length > 0 && (
            <Button variant="ghost" size="sm" onClick={() => setShowErrors(!showErrors)} aria-expanded={showErrors}>
              {showErrors ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
              {showErrors ? "Ukryj błędy" : "Pokaż błędy"}
            </Button>
          )}
        </div>

        {!problem && showErrors && (
          <ul className="flex flex-col divide-y divide-border rounded-lg border border-border text-small">
            {checked.errors.slice(0, ERRORS_SHOWN).map((error, index) => (
              <li key={index} className="flex gap-3 px-4 py-2">
                <span className="w-20 shrink-0 text-fg-muted tabular-nums">Wiersz {error.row}</span>
                <span className="w-32 shrink-0 text-fg-secondary">{FIELD_LABEL[error.field]}</span>
                <span className="min-w-0 flex-1 text-fg">{error.message}</span>
              </li>
            ))}
            {checked.errors.length > ERRORS_SHOWN && (
              <li className="px-4 py-2 text-fg-muted">i jeszcze {checked.errors.length - ERRORS_SHOWN}. Popraw plik i wczytaj go ponownie.</li>
            )}
          </ul>
        )}

        {statusColumn === -1 && !problem && (
          <p className="text-caption font-normal text-fg-muted">Bez kolumny „Status” wszystkie leady dostaną status „Nowy”.</p>
        )}
      </section>

      <div className="flex items-center justify-between gap-2">
        <Button variant="secondary" onClick={onBack}>
          <ArrowLeft aria-hidden />
          Wstecz
        </Button>
        <Button onClick={onNext} disabled={Boolean(problem) || checkingDuplicates || ready + duplicates === 0}>
          {duplicates > 0 ? "Dalej: duplikaty" : "Dalej: import"}
        </Button>
      </div>
    </>
  );
}

/** Pierwsze trzy wartości z kolumny, puste jako „—”, jak w Figmie. */
function samples(preview: ImportPreview, column: number) {
  return preview.rows
    .slice(0, 3)
    .map((row) => row.cells[column] || "—")
    .join(", ");
}
