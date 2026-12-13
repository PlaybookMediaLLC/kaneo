export function KanbanBoardSkeleton() {
  return (
    <div className="flex h-full w-full flex-col bg-linear-to-b from-muted/25 to-background">
      <header className="mb-6 mt-6 space-y-6 shrink-0 px-6">
        <div className="flex items-center justify-between">
          <div className="w-48 h-8 bg-muted/50 rounded-md animate-pulse" />
        </div>
      </header>

      <div className="relative min-h-0 flex-1">
        <div className="flex h-full flex-1 gap-4 overflow-x-auto px-4 pb-4 md:px-5">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={`kanban-column-skeleton-${i}`}
              className="h-full min-w-[min(20rem,calc(100vw-4.5rem))] w-full flex-1 rounded-xl border border-border/70 bg-card"
            >
              <div className="px-4 py-3 flex items-center justify-between">
                <div className="w-24 h-5 bg-muted/50 rounded animate-pulse" />
                <div className="w-8 h-5 bg-muted/50 rounded animate-pulse" />
              </div>

              <div className="px-2 pb-4 flex flex-col gap-3 flex-1">
                {[0, 1, 2].map((j) => (
                  <div
                    key={`kanban-task-skeleton-${j}`}
                    className="p-4 bg-card rounded-lg border border-border/50 animate-pulse"
                  >
                    <div className="space-y-3">
                      <div className="w-2/3 h-4 bg-muted/70 rounded" />
                      <div className="w-1/2 h-3 bg-muted/70 rounded" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
