import { LoadingLabel, Skeleton } from "@/components/ui/skeleton";

// Szkielet listy leadów w układzie gotowej listy: pasek widoków z wyszukiwarką i wiersze tabeli
// tej samej wysokości (h-9), żeby po wczytaniu nic nie przeskakiwało.
export function LeadsListSkeleton() {
  return (
    <div aria-busy className="flex min-h-0 flex-1 flex-col">
      <LoadingLabel>Wczytuję leady…</LoadingLabel>
      <div className="flex shrink-0 items-center gap-2 border-b border-border px-5 py-2.5">
        {["w-28", "w-40", "w-24", "w-34"].map((width) => (
          <Skeleton key={width} className={`h-7.5 rounded-md ${width}`} />
        ))}
        <Skeleton className="ml-auto h-8 w-70 rounded-md" />
      </div>
      <div className="min-h-0 flex-1 overflow-hidden">
        <div className="flex h-8.5 items-center gap-6 border-b border-border px-3">
          {["w-16", "w-14", "w-28", "w-24", "w-20"].map((width) => (
            <Skeleton key={width} className={`h-3 ${width}`} />
          ))}
        </div>
        {Array.from({ length: 12 }, (_, row) => (
          <div key={row} className="flex h-9 items-center gap-6 border-b border-border px-3">
            <span className="flex w-60 items-center gap-1.5">
              <Skeleton className="size-5 rounded-full" />
              <Skeleton className={row % 3 === 0 ? "h-3 w-36" : "h-3 w-28"} />
            </span>
            <Skeleton className="h-5 w-16 rounded-md" />
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-3 w-24" />
          </div>
        ))}
      </div>
    </div>
  );
}
