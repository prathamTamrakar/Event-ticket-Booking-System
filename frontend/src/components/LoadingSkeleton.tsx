export function EventGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading events">
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm animate-pulse"
        >
          <div className="h-36 w-full bg-violet-100/70" />
          <div className="p-5">
            <div className="h-6 w-3/4 rounded bg-slate-200" />
            <div className="mt-3 space-y-2">
              <div className="h-4 w-2/3 rounded bg-slate-100" />
              <div className="h-4 w-1/2 rounded bg-slate-100" />
            </div>
            <div className="mt-5 flex items-center justify-between pt-4 border-t border-slate-100">
              <div className="h-6 w-20 rounded bg-slate-200" />
              <div className="h-9 w-28 rounded-xl bg-violet-100" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-4" aria-label="Loading items">
      {Array.from({ length: rows }).map((_, index) => (
        <div
          key={index}
          className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm animate-pulse"
        >
          <div className="flex items-center justify-between">
            <div className="h-5 w-1/3 rounded bg-slate-200" />
            <div className="h-6 w-24 rounded-full bg-slate-200" />
          </div>
          <div className="mt-3 h-4 w-1/2 rounded bg-slate-100" />
          <div className="mt-2 h-4 w-1/4 rounded bg-slate-100" />
        </div>
      ))}
    </div>
  );
}
