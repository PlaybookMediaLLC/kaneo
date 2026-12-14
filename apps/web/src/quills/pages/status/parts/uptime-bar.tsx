import { useTranslation } from "react-i18next";
import { cn } from "../../../ui/upstream";

export interface UptimeDay {
  date: string;
  worstStatus: string;
  uptimePct: number;
}

export interface UptimeBarProps {
  componentName: string;
  days: readonly UptimeDay[];
  overallUptimePct?: number | null;
  windowDays?: number;
}

function segmentColor(status: string): string {
  switch (status) {
    case "operational":
      return "bg-success";
    case "degraded_performance":
      return "bg-warning";
    case "partial_outage":
    case "major_outage":
      return "bg-destructive";
    case "under_maintenance":
      return "bg-info";
    default:
      return "bg-muted-foreground/25";
  }
}

function averageUptime(days: readonly UptimeDay[]): number | null {
  if (!days.length) return null;
  const total = days.reduce((sum, day) => sum + day.uptimePct, 0);
  return total / days.length;
}

/** 90-day segmented visual uptime bar for a single status component. */
export function UptimeBar({
  componentName,
  days,
  overallUptimePct,
  windowDays = 90,
}: UptimeBarProps) {
  const { t } = useTranslation("quills");
  const visibleDays = days.slice(-windowDays);
  const padCount = Math.max(0, windowDays - visibleDays.length);
  const summaryPct = overallUptimePct ?? averageUptime(visibleDays);
  const label = t("status.uptimeBarLabel", { name: componentName });

  return (
    <div className="mt-2 space-y-1.5">
      <div
        role="img"
        aria-label={label}
        className="flex h-7 w-full items-stretch gap-0.5 overflow-hidden rounded"
      >
        {Array.from({ length: padCount }, (_, idx) => (
          <span
            key={`pad-${idx}`}
            title={t("status.noUptimeData")}
            aria-label={t("status.noUptimeData")}
            className="flex-1 rounded-[2px] bg-muted-foreground/20"
          />
        ))}
        {visibleDays.map((day) => {
          const pct = Number.isFinite(day.uptimePct)
            ? day.uptimePct.toFixed(2)
            : "0.00";
          const dayLabel =
            day.worstStatus === "no_data"
              ? t("status.uptimeDayNoData", { date: day.date })
              : t("status.uptimeDay", { date: day.date, percent: pct });
          return (
            <span
              key={day.date}
              title={dayLabel}
              aria-label={dayLabel}
              data-status={day.worstStatus}
              className={cn(
                "flex-1 rounded-[2px] transition-opacity hover:opacity-80",
                segmentColor(day.worstStatus),
              )}
            />
          );
        })}
      </div>
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{t("status.uptimeDaysAgo", { days: windowDays })}</span>
        <span className="font-medium text-foreground">
          {summaryPct !== null
            ? t("status.uptimePercent", { percent: summaryPct.toFixed(2) })
            : t("status.noUptimeData")}
        </span>
        <span>{t("status.uptimeToday")}</span>
      </div>
    </div>
  );
}
