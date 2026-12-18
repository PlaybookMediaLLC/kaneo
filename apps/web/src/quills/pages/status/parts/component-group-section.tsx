import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { GetPublicStatusPageResponse } from "../../../api/status/get-public-status-page";
import type { GetPublicStatusUptimeResponse } from "../../../api/status/get-public-status-uptime";
import { Card, cn } from "../../../ui/upstream";
import { StatusComponentList } from "./status-component-list";

type StatusComponent =
  GetPublicStatusPageResponse["ungroupedComponents"][number];
type StatusGroup = GetPublicStatusPageResponse["groups"][number];
type UptimeSeries = GetPublicStatusUptimeResponse["series"][number];

export interface ComponentGroupSectionProps {
  groups: readonly StatusGroup[];
  ungroupedComponents: readonly StatusComponent[];
  uptimeSeries: readonly UptimeSeries[];
}

const STATUS_SEVERITY: Record<string, number> = {
  operational: 0,
  under_maintenance: 1,
  degraded_performance: 2,
  partial_outage: 3,
  major_outage: 4,
};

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

function worstStatusOf(components: readonly StatusComponent[]): string {
  return components.reduce((worst, component) => {
    const currentRank = STATUS_SEVERITY[component.status] ?? 0;
    const worstRank = STATUS_SEVERITY[worst] ?? 0;
    return currentRank > worstRank ? component.status : worst;
  }, "operational");
}

/** Preserves status page component groups with collapsible headers and per-component 90-day uptime bars. */
export function ComponentGroupSection({
  groups,
  ungroupedComponents,
  uptimeSeries,
}: ComponentGroupSectionProps) {
  const { t } = useTranslation("quills");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const seriesById = new Map(
    uptimeSeries.map((series) => [series.componentId, series]),
  );

  const labelFor = (status: string) => {
    const key = COMPONENT_STATE_KEYS[status];
    return key ? t(key) : status;
  };

  if (!groups.length && !ungroupedComponents.length) return null;

  return (
    <div className="grid gap-4">
      {groups.map((group) => {
        const isCollapsed = collapsed[group.id] ?? group.collapsed;
        const groupStatus = worstStatusOf(group.components);
        return (
          <Card
            key={group.id}
            render={<section aria-labelledby={`status-group-${group.id}`} />}
            className="gap-3 p-5 text-sm"
          >
            <button
              type="button"
              id={`status-group-${group.id}`}
              aria-expanded={!isCollapsed}
              onClick={() =>
                setCollapsed((prev) => ({
                  ...prev,
                  [group.id]: !(prev[group.id] ?? group.collapsed),
                }))
              }
              className="flex w-full items-center justify-between gap-3 text-left"
            >
              <span className="flex items-center gap-2 text-base font-semibold">
                <ChevronDown
                  aria-hidden="true"
                  className={cn(
                    "size-4 text-muted-foreground transition-transform",
                    isCollapsed && "-rotate-90",
                  )}
                />
                {group.name}
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <span
                  aria-hidden="true"
                  className={cn("size-2 rounded-full", dotColor(groupStatus))}
                />
                {labelFor(groupStatus)}
              </span>
            </button>
            {!isCollapsed ? (
              <StatusComponentList
                components={group.components}
                seriesById={seriesById}
              />
            ) : null}
          </Card>
        );
      })}

      {ungroupedComponents.length ? (
        <Card
          render={<section aria-labelledby="status-group-ungrouped" />}
          className="gap-3 p-5 text-sm"
        >
          <h3
            id="status-group-ungrouped"
            className={groups.length ? "text-base font-semibold" : "sr-only"}
          >
            {t("status.otherComponents")}
          </h3>
          <StatusComponentList
            components={ungroupedComponents}
            seriesById={seriesById}
          />
        </Card>
      ) : null}
    </div>
  );
}
