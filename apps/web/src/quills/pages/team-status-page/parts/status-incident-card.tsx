import { MessageSquarePlus, Play, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ListStatusIncidentsResponse } from "../../../api/team/list-status-incidents";
import { Badge, Button, StatusBadge } from "../../../ui/upstream";
import {
  INCIDENT_LIFECYCLE_KEYS,
  type IncidentLifecycleValue,
} from "../status-labels";

type IncidentItem = ListStatusIncidentsResponse["incidents"][number];

export interface StatusIncidentCardProps {
  incident: IncidentItem;
  startBusy: boolean;
  onStartNow: () => void;
  onPostUpdate: () => void;
  onDelete: () => void;
}

export function StatusIncidentCard({
  incident,
  startBusy,
  onStartNow,
  onPostUpdate,
  onDelete,
}: StatusIncidentCardProps) {
  const { t } = useTranslation("quills");

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-medium text-sm text-foreground">
              {incident.title}
            </h3>
            <Badge variant="secondary" size="sm">
              {t(
                incident.kind === "maintenance"
                  ? "content-admin.status.incidents.kindMaintenance"
                  : "content-admin.status.incidents.kindIncident",
              )}
            </Badge>
            <StatusBadge tone={incident.resolvedAt ? "success" : "warning"}>
              {t(
                INCIDENT_LIFECYCLE_KEYS[
                  incident.status as IncidentLifecycleValue
                ],
              )}
            </StatusBadge>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {incident.affectedComponents.map((c) => c.name).join(", ")}
          </p>
        </div>
        <div className="flex items-center gap-1">
          {incident.kind === "maintenance" &&
          incident.status === "scheduled" ? (
            <Button
              type="button"
              size="xs"
              variant="outline"
              disabled={startBusy}
              onClick={onStartNow}
            >
              <Play className="size-3" aria-hidden="true" />
              {t("content-admin.status.incidents.startNow")}
            </Button>
          ) : null}
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={onPostUpdate}
          >
            <MessageSquarePlus className="size-3" aria-hidden="true" />
            {t("content-admin.status.incidents.postUpdate")}
          </Button>
          <Button
            type="button"
            size="icon-xs"
            variant="ghost"
            aria-label={t("content-admin.common.delete")}
            onClick={onDelete}
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
          </Button>
        </div>
      </div>
      {incident.updates.length > 0 ? (
        <ul className="space-y-1.5 border-t border-border pt-2 text-xs">
          {incident.updates.map((u) => (
            <li key={u.id} className="text-muted-foreground">
              <strong className="text-foreground">
                {t(INCIDENT_LIFECYCLE_KEYS[u.status as IncidentLifecycleValue])}
              </strong>{" "}
              {u.body}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
