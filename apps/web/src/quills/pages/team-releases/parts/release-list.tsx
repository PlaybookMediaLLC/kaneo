import { useTranslation } from "react-i18next";
import type { ListVerifiedReleasesResponse } from "../../../api/team/list-verified-releases";
import { Badge } from "../../../ui/upstream";

export interface ReleaseListProps {
  items: ListVerifiedReleasesResponse["items"];
  activeId: string;
  statusLabels: { draft: string; approved?: string; shipped: string };
  onSelect: (id: string) => void;
}

export function ReleaseList({
  items,
  activeId,
  statusLabels,
  onSelect,
}: ReleaseListProps) {
  const { t } = useTranslation("quills");

  return (
    <ul
      aria-label={t("team-releases.listLabel")}
      className="flex flex-col divide-y rounded-lg border border-border bg-card"
    >
      {items.map((item) => (
        <li key={item.id}>
          <button
            type="button"
            onClick={() => onSelect(item.id)}
            aria-current={item.id === activeId ? "true" : undefined}
            className={`flex w-full flex-col gap-1 px-4 py-3 text-left transition-colors ${
              item.id === activeId ? "bg-muted/70" : "hover:bg-muted/40"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-medium">
                {item.version}
              </span>
              <Badge
                variant={item.status === "draft" ? "secondary" : "default"}
              >
                {statusLabels[item.status] ?? item.status}
              </Badge>
            </div>
            <span className="truncate text-sm font-medium text-foreground">
              {item.title}
            </span>
            <span className="text-xs text-muted-foreground">
              {t("team-releases.counts", {
                posts: item.postCount,
                tickets: item.ticketCount,
                tasks: item.taskCount,
              })}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
