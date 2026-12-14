import { useTranslation } from "react-i18next";
import type { GetPublicStatusPageResponse } from "../../../api/status/get-public-status-page";
import type { GetPublicStatusUptimeResponse } from "../../../api/status/get-public-status-uptime";
import { cn } from "../../../ui/upstream";
import { UptimeBar } from "./uptime-bar";

type StatusComponent =
  GetPublicStatusPageResponse["ungroupedComponents"][number];
type UptimeSeries = GetPublicStatusUptimeResponse["series"][number];

const COMPONENT_STATE_KEYS: Record<string, string> = {
  operational: "status.componentState.operational",
  under_maintenance: "status.componentState.under_maintenance",
  degraded_performance: "status.componentState.degraded_performance",
  partial_outage: "status.componentState.partial_outage",
  major_outage: "status.componentState.major_outage",
};

function dotColor(status: string): string {
  if (status === "operational") return "bg-success";
  if (status === "under_maintenance") return "bg-info";
  if (status === "degraded_performance") return "bg-warning";
  return "bg-destructive";
}

export interface StatusComponentListProps {
  components: readonly StatusComponent[];
  seriesById: ReadonlyMap<string, UptimeSeries>;
}

/** Renders a list of status components with status indicator and 90-day uptime bar. */
export function StatusComponentList({
  components,
  seriesById,
}: StatusComponentListProps) {
  const { t } = useTranslation("quills");
  const labelFor = (status: string) => {
    const key = COMPONENT_STATE_KEYS[status];
    return key ? t(key) : status;
  };

  return (
    <ul className="divide-y divide-border">
      {components.map((component) => {
        const series = seriesById.get(component.id);
        return (
          <li key={component.id} className="py-3.5 first:pt-1 last:pb-1">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-medium text-foreground">{component.name}</p>
                {component.description ? (
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {component.description}
                  </p>
                ) : null}
              </div>
              <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <span
                  aria-hidden="true"
                  className={cn(
                    "size-2 rounded-full",
                    dotColor(component.status),
                  )}
                />
                {labelFor(component.status)}
              </span>
            </div>
            {component.showUptime && series && series.days.length > 0 ? (
              <UptimeBar componentName={component.name} days={series.days} />
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
