import type { StatusTone } from "../../ui/upstream";

export type ComponentStatusValue =
  | "operational"
  | "degraded_performance"
  | "partial_outage"
  | "major_outage"
  | "under_maintenance";

export type IncidentImpactValue =
  | "none"
  | "minor"
  | "major"
  | "critical"
  | "maintenance";

export type IncidentLifecycleValue =
  | "investigating"
  | "identified"
  | "monitoring"
  | "resolved"
  | "scheduled"
  | "in_progress"
  | "verifying"
  | "completed";

export const COMPONENT_STATUSES: ComponentStatusValue[] = [
  "operational",
  "degraded_performance",
  "partial_outage",
  "major_outage",
  "under_maintenance",
];

export const INCIDENT_STATUSES: IncidentLifecycleValue[] = [
  "investigating",
  "identified",
  "monitoring",
  "resolved",
];

export const MAINTENANCE_STATUSES: IncidentLifecycleValue[] = [
  "scheduled",
  "in_progress",
  "verifying",
  "completed",
];

export const INCIDENT_IMPACTS: IncidentImpactValue[] = [
  "none",
  "minor",
  "major",
  "critical",
];

export const COMPONENT_STATUS_KEYS: Record<ComponentStatusValue, string> = {
  operational: "content-admin.status.componentStatus.operational",
  degraded_performance:
    "content-admin.status.componentStatus.degraded_performance",
  partial_outage: "content-admin.status.componentStatus.partial_outage",
  major_outage: "content-admin.status.componentStatus.major_outage",
  under_maintenance: "content-admin.status.componentStatus.under_maintenance",
};

export const INCIDENT_IMPACT_KEYS: Record<IncidentImpactValue, string> = {
  none: "content-admin.status.impact.none",
  minor: "content-admin.status.impact.minor",
  major: "content-admin.status.impact.major",
  critical: "content-admin.status.impact.critical",
  maintenance: "content-admin.status.impact.maintenance",
};

export const INCIDENT_LIFECYCLE_KEYS: Record<IncidentLifecycleValue, string> = {
  investigating: "content-admin.status.lifecycle.investigating",
  identified: "content-admin.status.lifecycle.identified",
  monitoring: "content-admin.status.lifecycle.monitoring",
  resolved: "content-admin.status.lifecycle.resolved",
  scheduled: "content-admin.status.lifecycle.scheduled",
  in_progress: "content-admin.status.lifecycle.in_progress",
  verifying: "content-admin.status.lifecycle.verifying",
  completed: "content-admin.status.lifecycle.completed",
};

export function statusToneForComponent(
  status: ComponentStatusValue,
): StatusTone {
  if (status === "operational") return "success";
  if (status === "under_maintenance") return "neutral";
  if (status === "degraded_performance") return "warning";
  return "destructive";
}

export function statusBarClass(status: ComponentStatusValue): string {
  if (status === "operational") return "bg-success";
  if (status === "under_maintenance") return "bg-info";
  if (status === "degraded_performance") return "bg-warning";
  return "bg-destructive";
}

export function swapOrder(
  ids: string[],
  id: string,
  direction: -1 | 1,
): string[] | null {
  const index = ids.indexOf(id);
  const swapIndex = index + direction;
  if (index < 0 || swapIndex < 0 || swapIndex >= ids.length) return null;
  const next = [...ids];
  const current = next[index];
  next[index] = next[swapIndex];
  next[swapIndex] = current;
  return next;
}

export function subscribersToCsv(
  rows: Array<{
    displayName: string | null;
    email: string | null;
    scope: string;
    componentCount: number;
    source: string;
    unsubscribedAt: string | null;
    createdAt: string;
  }>,
): string {
  const escape = (value: string | number | null) => {
    const str = value === null ? "" : String(value);
    return /[",\n]/.test(str) ? `"${str.replaceAll('"', '""')}"` : str;
  };
  const header = [
    "displayName",
    "email",
    "scope",
    "componentCount",
    "source",
    "unsubscribedAt",
    "createdAt",
  ].join(",");
  const lines = rows.map((row) =>
    [
      row.displayName,
      row.email,
      row.scope,
      row.componentCount,
      row.source,
      row.unsubscribedAt,
      row.createdAt,
    ]
      .map(escape)
      .join(","),
  );
  return [header, ...lines].join("\n");
}

export function statusMutationErrorKey(
  err: unknown,
  fallback:
    | "content-admin.common.saveFailed"
    | "content-admin.common.actionFailed" = "content-admin.common.saveFailed",
): string {
  return (err as { kind?: string } | null)?.kind === "noAccess"
    ? "settings.saveDenied"
    : fallback;
}
