"use client";

import { ArrowLeft, Check, CircleAlert, CircleCheck, Download, FileSpreadsheet, RotateCw, Upload } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Button, buttonClassName } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { pluralPl } from "@/lib/dashboard";
import type { ExistingLead, ImportResult } from "@/lib/dal/import";
import { findDuplicatesAction, importLeadsAction, readImportFileAction, type ImportPreview } from "./actions";
import { ColumnsStep } from "./columns-step";
import { DuplicatesStep } from "./duplicates-step";
import { findFileDuplicates, IMPORT_LIMITS, rowsToImport, validateRows, type ColumnMapping } from "./mapping";
import { Picker } from "./picker";
import { viewHref } from "../leady/views";

// Kreator importu (Figma: D05 to krok 2). Plik i podgląd żyją tylko w przeglądarce, aż szef kliknie
// „Importuj”; wtedy plik idzie na serwer jeszcze raz i tam jest sprawdzany od nowa.

const STEPS = [
  { id: "file", label: "Plik" },
  { id: "columns", label: "Kolumny i podgląd" },
  { id: "duplicates", label: "Duplikaty" },
  { id: "import", label: "Import" },
] as const;
type Step = (typeof STEPS)[number]["id"];

/** Numery w CRM dla konkretnego zestawu kluczy; `keys` pozwala rozpoznać nieaktualną odpowiedź. */
type ExistingState = { keys: string; byKey: Map<string, ExistingLead> } | { keys: string; error: string };

export function ImportWizard({ assignable }: { assignable: { id: string; name: string }[] }) {
  const [step, setStep] = useState<Step>("file");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping>([]);
  const [existing, setExisting] = useState<ExistingState | null>(null);
  const [addAnyway, setAddAnyway] = useState<ReadonlySet<number>>(new Set());
  const [ownerId, setOwnerId] = useState("");
  const [result, setResult] = useState<ImportResult | null>(null);

  const checked = useMemo(() => validateRows(preview?.rows ?? [], mapping), [preview, mapping]);
  const fileDuplicates = useMemo(() => findFileDuplicates(checked.valid), [checked]);
  const keys = useMemo(() => [...new Set(checked.valid.map((row) => row.key))].sort().join(","), [checked]);
  const knownExisting = existing && existing.keys === keys && "byKey" in existing ? existing.byKey : null;

  // Numery z pliku sprawdzamy w CRM od razu i ponownie, gdy zmieni się kolumna z telefonem
  // (albo inna zmiana odsieje lub doda poprawne wiersze). Spóźnioną odpowiedź do starych kluczy pomijamy.
  useEffect(() => {
    if (!keys) return;
    let current = true;
    findDuplicatesAction(keys.split(",")).then((response) => {
      if (!current) return;
      setExisting(
        "error" in response
          ? { keys, error: response.error }
          : { keys, byKey: new Map(response.existing.map((lead) => [lead.key, lead])) },
      );
    });
    return () => {
      current = false;
    };
  }, [keys]);

  const duplicates = useMemo(
    () =>
      checked.valid
        .filter(({ row, key }) => fileDuplicates.has(row) || knownExisting?.has(key))
        .map((item) => ({ ...item, existing: knownExisting?.get(item.key) ?? null, firstRow: fileDuplicates.get(item.row) ?? null })),
    [checked, fileDuplicates, knownExisting],
  );
  const toImport = useMemo(
    () => rowsToImport(checked.valid, new Set(knownExisting?.keys()), addAnyway),
    [checked, knownExisting, addAnyway],
  );

  function startOver() {
    setStep("file");
    setFile(null);
    setPreview(null);
    setMapping([]);
    setExisting(null);
    setAddAnyway(new Set());
    setResult(null);
  }

  const stepIndex = result ? STEPS.length : STEPS.findIndex((item) => item.id === step);
  const checkingDuplicates = keys !== "" && !knownExisting && !(existing?.keys === keys && "error" in existing);

  return (
    <div className="mx-auto flex w-full max-w-220 flex-col gap-5 px-5 py-7">
      <Stepper current={stepIndex} />

      {step === "file" && (
        <FileStep
          onRead={(chosen, read) => {
            setFile(chosen);
            setPreview(read);
            setMapping(read.mapping);
            setAddAnyway(new Set());
            setStep("columns");
          }}
        />
      )}

      {preview && step !== "file" && <FileBar preview={preview} onChange={startOver} disabled={Boolean(result)} />}

      {preview && step === "columns" && (
        <ColumnsStep
          preview={preview}
          mapping={mapping}
          onMappingChange={setMapping}
          checked={checked}
          ready={checked.valid.length - duplicates.length}
          duplicates={duplicates.length}
          checkingDuplicates={checkingDuplicates}
          duplicatesError={existing?.keys === keys && "error" in existing ? existing.error : null}
          onBack={startOver}
          onNext={() => setStep(duplicates.length > 0 ? "duplicates" : "import")}
        />
      )}

      {preview && step === "duplicates" && (
        <DuplicatesStep
          duplicates={duplicates}
          addAnyway={addAnyway}
          onAddAnywayChange={setAddAnyway}
          onBack={() => setStep("columns")}
          onNext={() => setStep("import")}
        />
      )}

      {preview && file && step === "import" && !result && (
        <FinishStep
          file={file}
          mapping={mapping}
          addAnyway={addAnyway}
          count={toImport.length}
          skippedDuplicates={duplicates.length - duplicates.filter((item) => addAnyway.has(item.row)).length}
          skippedInvalid={checked.invalidRows}
          assignable={assignable}
          ownerId={ownerId}
          onOwnerChange={setOwnerId}
          onBack={() => setStep(duplicates.length > 0 ? "duplicates" : "columns")}
          onDone={setResult}
        />
      )}

      {result && <ImportDone result={result} pooled={!ownerId} onAgain={startOver} />}
    </div>
  );
}

function Stepper({ current }: { current: number }) {
  return (
    <ol className="flex items-center gap-3">
      {STEPS.map((item, index) => {
        const done = index < current;
        const active = index === current;
        return (
          <li key={item.id} className={cn("flex items-center gap-3", index > 0 && "flex-1")}>
            {index > 0 && <span aria-hidden className="h-px flex-1 bg-border" />}
            <span className="flex items-center gap-2" aria-current={active ? "step" : undefined}>
              <span
                className={cn(
                  "grid size-5.5 shrink-0 place-items-center rounded-full text-caption tabular-nums",
                  done && "bg-brand-subtle text-fg-brand",
                  active && "bg-brand text-fg-on-brand",
                  !done && !active && "bg-subtle text-fg-muted",
                )}
              >
                {done ? <Check aria-label="zrobione" className="size-3.5" /> : index + 1}
              </span>
              <span className={cn("text-label whitespace-nowrap", active ? "text-fg" : done ? "text-fg-secondary" : "text-fg-muted")}>
                {item.label}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function FileStep({ onRead }: { onRead: (file: File, preview: ImportPreview) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [pending, startTransition] = useTransition();

  function read(file: File | undefined) {
    if (!file || pending) return;
    // Za duży plik odrzucamy od razu, bez wysyłania go na serwer.
    if (file.size > IMPORT_LIMITS.maxFileBytes) {
      setError("Plik jest większy niż 2 MB. Podziel go na mniejsze części.");
      return;
    }
    setError(null);
    startTransition(async () => {
      const data = new FormData();
      data.set("file", file);
      const response = await readImportFileAction(data);
      if ("error" in response) setError(response.error);
      else onRead(file, response.preview);
    });
  }

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 className="text-h3">Wybierz plik z leadami</h2>
        <p className="text-small text-fg-secondary">
          Arkusz Excela (.xlsx) albo CSV, do 2 MB i {IMPORT_LIMITS.maxRows} wierszy. Pierwszy wiersz to nagłówki kolumn,
          z .xlsx czytamy pierwszy arkusz.
        </p>
      </div>

      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          read(event.dataTransfer.files[0]);
        }}
        className={cn(
          "flex flex-col items-center gap-3 rounded-lg border border-dashed border-border-strong px-6 py-12 text-center transition-colors",
          dragging ? "border-brand bg-brand-subtle" : "bg-hover",
        )}
      >
        <span className="grid size-12 place-items-center rounded-lg bg-surface text-fg-secondary shadow-sm">
          <Upload aria-hidden className="size-5" />
        </span>
        <p className="text-body font-medium">{pending ? "Czytam plik…" : "Przeciągnij plik tutaj"}</p>
        <input
          ref={input}
          type="file"
          accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
          className="sr-only"
          tabIndex={-1}
          onChange={(event) => {
            read(event.currentTarget.files?.[0]);
            // Ten sam plik wybrany drugi raz (np. po poprawkach w Excelu) ma też wywołać onChange.
            event.currentTarget.value = "";
          }}
        />
        <Button variant="secondary" onClick={() => input.current?.click()} disabled={pending}>
          Wybierz plik z dysku
        </Button>
      </div>

      {error && (
        <p role="alert" className="flex items-start gap-2 rounded-md bg-danger-subtle px-3 py-2.5 text-small text-fg-danger">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}

      <p className="text-small text-fg-secondary">
        Nie masz pliku pod ręką?{" "}
        <a href="/przyklad-importu.xlsx" download className="inline-flex items-center gap-1 font-medium text-fg-brand hover:underline">
          <Download aria-hidden className="size-3.5" />
          Pobierz przykładowy arkusz
        </a>{" "}
        z fikcyjnymi leadami, duplikatami i błędami do sprawdzenia.
      </p>
    </section>
  );
}

function FileBar({ preview, onChange, disabled }: { preview: ImportPreview; onChange: () => void; disabled: boolean }) {
  const rows = preview.rows.length;
  return (
    <div className="flex items-center gap-2.5 rounded-lg border border-border bg-hover py-2.5 pr-2.5 pl-3.5">
      <FileSpreadsheet aria-hidden className="size-4 shrink-0 text-fg-secondary" />
      <p className="min-w-0 flex-1 truncate text-body font-medium">
        {preview.fileName}
        {preview.sheetName && <> · arkusz „{preview.sheetName}”</>} · {rows} {pluralPl(rows, "wiersz", "wiersze", "wierszy")}
      </p>
      {!disabled && (
        <Button variant="ghost" onClick={onChange}>
          <RotateCw aria-hidden />
          Zmień plik
        </Button>
      )}
    </div>
  );
}

function FinishStep({
  file,
  mapping,
  addAnyway,
  count,
  skippedDuplicates,
  skippedInvalid,
  assignable,
  ownerId,
  onOwnerChange,
  onBack,
  onDone,
}: {
  file: File;
  mapping: ColumnMapping;
  addAnyway: ReadonlySet<number>;
  count: number;
  skippedDuplicates: number;
  skippedInvalid: number;
  assignable: { id: string; name: string }[];
  ownerId: string;
  onOwnerChange: (ownerId: string) => void;
  onBack: () => void;
  onDone: (result: ImportResult) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit() {
    setError(null);
    startTransition(async () => {
      const data = new FormData();
      data.set("file", file);
      data.set("mapping", JSON.stringify(mapping));
      data.set("addAnyway", JSON.stringify([...addAnyway]));
      data.set("ownerId", ownerId);
      const response = await importLeadsAction(data);
      if ("error" in response) setError(response.error);
      else onDone(response.result);
    });
  }

  return (
    <>
      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-h3">Sprawdź i zaimportuj</h2>
          <p className="text-small text-fg-secondary">
            Leady zapiszą się wszystkie naraz albo żaden. W historii każdego będzie widać, z którego pliku pochodzi.
          </p>
        </div>

        <dl className="grid grid-cols-3 gap-3">
          <Figure label="Trafi do CRM" value={count} tone="text-fg-brand" />
          <Figure label="Pominięte duplikaty" value={skippedDuplicates} tone="text-fg-accent" />
          <Figure label="Pominięte z błędami" value={skippedInvalid} tone="text-fg-danger" />
        </dl>

        <div className="flex max-w-90 flex-col gap-1.5">
          <span aria-hidden className="text-label text-fg-secondary">
            Komu przypisać leady
          </span>
          <Picker
            label="Komu przypisać leady"
            value={ownerId}
            onValueChange={onOwnerChange}
            options={[{ value: "", label: "Nieprzypisane (pula)" }, ...assignable.map((rep) => ({ value: rep.id, label: rep.name }))]}
            disabled={pending}
          />
          <p className="text-caption font-normal text-fg-muted">
            {ownerId
              ? "Wszystkie leady z pliku trafią na listę tego handlowca."
              : "Trafią do widoku „Nieprzypisane”, rozdzielisz je później."}
          </p>
        </div>

        {error && (
          <p role="alert" className="flex items-start gap-2 rounded-md bg-danger-subtle px-3 py-2.5 text-small text-fg-danger">
            <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
            {error}
          </p>
        )}
      </section>

      <div className="flex items-center justify-between gap-2">
        <Button variant="secondary" onClick={onBack} disabled={pending}>
          <ArrowLeft aria-hidden />
          Wstecz
        </Button>
        <Button onClick={submit} disabled={pending || count === 0}>
          {pending ? "Importuję…" : `Importuj ${count} ${pluralPl(count, "lead", "leady", "leadów")}`}
        </Button>
      </div>
    </>
  );
}

function Figure({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-lg border border-border px-4 py-3">
      <dt className="text-small text-fg-secondary">{label}</dt>
      <dd className={cn("text-kpi tabular-nums", tone)}>{value}</dd>
    </div>
  );
}

function ImportDone({ result, pooled, onAgain }: { result: ImportResult; pooled: boolean; onAgain: () => void }) {
  const { imported, skippedDuplicates, skippedInvalid } = result;
  const skipped = [
    skippedDuplicates > 0 && `${skippedDuplicates} ${pluralPl(skippedDuplicates, "duplikat", "duplikaty", "duplikatów")}`,
    skippedInvalid > 0 && `${skippedInvalid} ${pluralPl(skippedInvalid, "wiersz z błędem", "wiersze z błędami", "wierszy z błędami")}`,
  ].filter(Boolean);

  return (
    <section role="status" className="flex flex-col items-center gap-3 rounded-lg border border-border px-6 py-12 text-center">
      <span className="grid size-12 place-items-center rounded-lg bg-status-won-bg text-status-won-fg">
        <CircleCheck aria-hidden className="size-5" />
      </span>
      <h2 className="text-h3">
        Zaimportowano {imported} {pluralPl(imported, "lead", "leady", "leadów")}
      </h2>
      <p className="max-w-110 text-body text-fg-secondary">
        {skipped.length > 0 ? `Pominięto: ${skipped.join(" i ")}.` : "Wszystkie wiersze z pliku trafiły do CRM."}
      </p>
      <div className="mt-1 flex gap-2">
        <Button variant="secondary" onClick={onAgain}>
          Importuj kolejny plik
        </Button>
        {imported > 0 && (
          <Link href={pooled ? viewHref("nieprzypisane") : "/leady"} className={buttonClassName()}>
            Przejdź do leadów
          </Link>
        )}
      </div>
    </section>
  );
}
