import { Eye, EyeOff, SquareKanban } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LoadingLabel, Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { getAssignableUsers } from "@/lib/dal/lead";
import { getPipeline, type PipelineFilters } from "@/lib/dal/leads";
import { getCurrentUser } from "@/lib/dal/user";
import { formatPln, INTERESTS } from "@/lib/leads";
import { NewLeadPanel } from "../_new-lead/new-lead-panel";
import { Board } from "./board";
import { FilterMenu } from "./filter-menu";
import { filtersFromParams, pipelineHref } from "./params";

export const metadata: Metadata = {
  title: "Pipeline",
};

export default function PipelinePage({ searchParams }: PageProps<"/pipeline">) {
  return (
    <main className="flex min-h-0 flex-1 flex-col">
      {/* Tablica zależy od sesji (kto patrzy) i filtrów w adresie, więc renderuje się przy każdym żądaniu. */}
      <Suspense
        fallback={
          <>
            <Header />
            <BoardSkeleton />
          </>
        }
      >
        <Pipeline searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Pipeline({ searchParams }: Pick<PageProps<"/pipeline">, "searchParams">) {
  const filters = filtersFromParams(await searchParams);
  const user = await getCurrentUser();
  const isManager = user.role === "manager";
  const [columns, assignable] = await Promise.all([getPipeline(filters), isManager ? getAssignableUsers() : null]);
  const inProgress = columns.find((column) => column.status === "offer")?.total ?? 0;

  return (
    <>
      <Header inProgress={inProgress} addLead={<NewLeadPanel assignable={assignable} />} />
      <Filters filters={filters} assignable={assignable} />
      <Board columns={columns} now={new Date()} />
    </>
  );
}

// Kolumny w tych samych wymiarach co tablica (board.tsx), z kilkoma kartami w każdej.
function BoardSkeleton() {
  return (
    <div aria-busy className="flex min-h-0 flex-1 gap-3 overflow-hidden p-5">
      <LoadingLabel>Wczytuję pipeline…</LoadingLabel>
      {[3, 2, 2, 1].map((cards, column) => (
        <div key={column} className="flex w-70 shrink-0 flex-col gap-2 rounded-lg bg-subtle px-2 pt-3 pb-2">
          <Skeleton className="mx-1 mb-1 h-4 w-24 bg-border" />
          {Array.from({ length: cards }, (_, card) => (
            <div key={card} className="flex h-21 flex-col gap-2 rounded-lg border border-border bg-surface p-3">
              <Skeleton className="h-3.5 w-36" />
              <Skeleton className="h-3 w-44" />
              <Skeleton className="mt-auto h-3 w-24" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function Header({ inProgress, addLead }: { inProgress?: number; addLead?: React.ReactNode }) {
  return (
    <header className="flex h-13 shrink-0 items-center gap-2.5 border-b border-border px-5">
      <SquareKanban aria-hidden className="size-5 text-fg-secondary" />
      <h1 className="text-h2">Pipeline</h1>
      {inProgress !== undefined && (
        <span className="text-body text-fg-muted tabular-nums">Oferty w toku: {formatPln(inProgress)}</span>
      )}
      <div className="ml-auto">{addLead}</div>
    </header>
  );
}

function Filters({ filters, assignable }: { filters: PipelineFilters; assignable: { id: string; name: string }[] | null }) {
  const ownerName =
    filters.owner === "unassigned" ? "nieprzypisani" : assignable?.find((rep) => rep.id === filters.owner)?.name;

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-border px-5 py-2.5">
      {/* Handlowiec widzi tylko swoje leady, więc ten filtr jest dla szefa. */}
      {assignable && (
        <FilterMenu
          icon="users"
          label={`Handlowiec: ${ownerName ?? "wszyscy"}`}
          active={Boolean(filters.owner)}
          options={[
            { label: "Wszyscy", href: pipelineHref(filters, { owner: undefined }), selected: !filters.owner },
            ...assignable.map((rep) => ({
              label: rep.name,
              href: pipelineHref(filters, { owner: rep.id }),
              selected: filters.owner === rep.id,
            })),
            {
              label: "Nieprzypisani",
              href: pipelineHref(filters, { owner: "unassigned" }),
              selected: filters.owner === "unassigned",
            },
          ]}
        />
      )}
      <FilterMenu
        icon="sun"
        label={filters.interest ?? "Zainteresowanie"}
        active={Boolean(filters.interest)}
        options={[
          { label: "Wszystkie", href: pipelineHref(filters, { interest: undefined }), selected: !filters.interest },
          ...INTERESTS.map((interest) => ({
            label: interest,
            href: pipelineHref(filters, { interest }),
            selected: filters.interest === interest,
          })),
        ]}
      />
      <Link
        href={pipelineHref(filters, { showLost: !filters.showLost })}
        aria-pressed={filters.showLost}
        className={cn(
          "flex h-7.5 items-center gap-1.5 rounded-md border px-2.5 text-body outline-none focus-visible:ring-3 focus-visible:ring-brand/25",
          filters.showLost ? "border-brand bg-brand-subtle text-fg-brand" : "border-border bg-surface text-fg-secondary hover:bg-hover",
        )}
      >
        {filters.showLost ? <Eye aria-hidden className="size-4" /> : <EyeOff aria-hidden className="size-4" />}
        Utraceni
        <span className="rounded-sm bg-subtle px-1.5 text-caption text-fg-secondary">
          {filters.showLost ? "widoczni" : "ukryci"}
        </span>
      </Link>
    </div>
  );
}
