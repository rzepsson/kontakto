"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { pluralPl } from "@/lib/dashboard";
import type { ExistingLead } from "@/lib/dal/import";
import { STATUS_LABEL } from "@/lib/leads";
import type { ValidRow } from "./mapping";

// Krok 3 kreatora: wiersze z numerem, który już jest w CRM albo powtarza się w pliku.
// Domyślnie je pomijamy, szef może świadomie dodać wybrane (np. dwie osoby z jednym numerem domowym).

export type DuplicateRow = ValidRow & { existing: ExistingLead | null; firstRow: number | null };

export function DuplicatesStep({
  duplicates,
  addAnyway,
  onAddAnywayChange,
  onBack,
  onNext,
}: {
  duplicates: DuplicateRow[];
  addAnyway: ReadonlySet<number>;
  onAddAnywayChange: (rows: ReadonlySet<number>) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  const added = duplicates.filter((item) => addAnyway.has(item.row)).length;

  function decide(row: number, add: boolean) {
    const next = new Set(addAnyway);
    if (add) next.add(row);
    else next.delete(row);
    onAddAnywayChange(next);
  }

  return (
    <>
      <section className="flex flex-col gap-5">
        <div className="flex items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="text-h3">
              {duplicates.length} {pluralPl(duplicates.length, "możliwy duplikat", "możliwe duplikaty", "możliwych duplikatów")}
            </h2>
            <p className="text-small text-fg-secondary">
              Te numery telefonu już są w CRM albo powtarzają się w pliku. Domyślnie je pomijamy, zaznacz te, które mimo to
              dodać.
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            <Button variant="secondary" size="sm" onClick={() => onAddAnywayChange(new Set())} disabled={added === 0}>
              Pomiń wszystkie
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onAddAnywayChange(new Set([...addAnyway, ...duplicates.map((item) => item.row)]))}
              disabled={added === duplicates.length}
            >
              Dodaj wszystkie
            </Button>
          </div>
        </div>

        <table className="w-full table-fixed border-separate border-spacing-0 overflow-hidden rounded-lg border border-border">
          <thead className="bg-hover text-left text-caption text-fg-secondary">
            <tr>
              <th scope="col" className="w-20 px-4 py-2 font-medium">
                Wiersz
              </th>
              <th scope="col" className="px-4 py-2 font-medium">
                W pliku
              </th>
              <th scope="col" className="px-4 py-2 font-medium">
                Już jest
              </th>
              <th scope="col" className="w-57 px-4 py-2 font-medium">
                Decyzja
              </th>
            </tr>
          </thead>
          <tbody>
            {duplicates.map((item) => (
              <tr key={item.row}>
                <td className="border-t border-border px-4 py-2.5 text-small text-fg-muted tabular-nums">{item.row}</td>
                <td className="border-t border-border px-4 py-2.5">
                  <p className="truncate text-body font-medium">{item.lead.name}</p>
                  <p className="truncate text-small text-fg-muted tabular-nums">{item.lead.phone}</p>
                </td>
                <td className="border-t border-border px-4 py-2.5">
                  {item.existing ? (
                    <>
                      <Link
                        href={`/leady/${item.existing.id}`}
                        target="_blank"
                        className="flex items-center gap-1 truncate text-body font-medium text-fg-brand hover:underline"
                      >
                        {item.existing.name}
                        <ArrowRight aria-hidden className="size-3.5 shrink-0" />
                      </Link>
                      <p className="truncate text-small text-fg-muted">
                        W CRM · {STATUS_LABEL[item.existing.status]} · {item.existing.ownerName ?? "Nieprzypisany"}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-body">Powtórzony w pliku</p>
                      <p className="text-small text-fg-muted tabular-nums">ten sam numer co wiersz {item.firstRow}</p>
                    </>
                  )}
                </td>
                <td className="border-t border-border px-4 py-2.5">
                  <Decision add={addAnyway.has(item.row)} onChange={(add) => decide(item.row, add)} label={`Wiersz ${item.row}`} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="flex items-center justify-between gap-2">
        <Button variant="secondary" onClick={onBack}>
          <ArrowLeft aria-hidden />
          Wstecz
        </Button>
        <Button onClick={onNext}>Dalej: import</Button>
      </div>
    </>
  );
}

/** Przełącznik „Pomiń / Dodaj mimo to” jako dwie opcje radiowe (czytnik ekranu ogłasza, która jest wybrana). */
function Decision({ add, onChange, label }: { add: boolean; onChange: (add: boolean) => void; label: string }) {
  const option = (value: boolean, text: string) => (
    <button
      type="button"
      role="radio"
      aria-checked={add === value}
      onClick={() => onChange(value)}
      className={cn(
        "h-7 flex-1 cursor-pointer rounded-sm px-2.5 text-label whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-brand/25",
        add === value ? "bg-surface text-fg shadow-sm" : "text-fg-secondary hover:text-fg",
      )}
    >
      {text}
    </button>
  );

  return (
    <div role="radiogroup" aria-label={label} className="flex gap-0.5 rounded-md bg-subtle p-0.5">
      {option(false, "Pomiń")}
      {option(true, "Dodaj mimo to")}
    </div>
  );
}
