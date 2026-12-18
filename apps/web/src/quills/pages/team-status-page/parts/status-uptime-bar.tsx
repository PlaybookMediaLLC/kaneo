import { useTranslation } from "react-i18next";
import type { GetStatusSummaryResponse } from "../../../api/team/get-status-summary";
import type { GetStatusUptimeResponse } from "../../../api/team/get-status-uptime";
import { Card, CardContent, StatusBadge, cn } from "../../../ui/upstream";
import {
  COMPONENT_STATUS_KEYS,
  statusBarClass,
  statusToneForComponent,
  type ComponentStatusValue,
} from "../status-labels";

export interface StatusUptimeBarProps {
  summary: GetStatusSummaryResponse;
  uptime: GetStatusUptimeResponse | undefined;
}

export function StatusUptimeBar({ summary, uptime }: StatusUptimeBarProps) {
  const { t } = useTranslation("quills");
  const topStatus = summary.topLevelStatus as ComponentStatusValue;
  const days = uptime?.series[0]?.days ?? [];
  const uptimeLabel =
    summary.uptime90d === null
      ? t("content-admin.status.overview.noUptime")
      : t("content-admin.status.overview.uptimeValue", {
          pct: summary.uptime90d.toFixed(2),
        });

  return (
    <Card>
      <CardContent className="flex flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <StatusBadge tone={statusToneForComponent(topStatus)}>
              {t(COMPONENT_STATUS_KEYS[topStatus])}
            </StatusBadge>
            <span className="text-sm font-medium text-foreground">
              {uptimeLabel}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
            <span>
              {t("content-admin.status.overview.incidents30d", {
                count: summary.incidentsLast30d,
              })}
            </span>
            <span>
              {t("content-admin.status.overview.activeSubscribers", {
                count: summary.subscribers.active,
              })}
            </span>
          </div>
        </div>
        {days.length > 0 ? (
          <div
            className="flex h-6 w-full items-stretch gap-0.5 overflow-hidden rounded"
            role="img"
            aria-label={t("content-admin.status.overview.uptimeBarLabel")}
          >
            {days.map((day) => (
              <span
                key={day.date}
                title={t("content-admin.status.overview.dayTooltip", {
                  date: day.date,
                  pct: day.uptimePct.toFixed(2),
                })}
                className={cn(
                  "flex-1 rounded-xs",
                  statusBarClass(day.worstStatus as ComponentStatusValue),
                )}
              />
            ))}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
