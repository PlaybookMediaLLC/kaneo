import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { ListStatusIncidentsResponse } from "../../../api/team/list-status-incidents";
import {
  Button,
  Dialog,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from "../../../ui/upstream";
import {
  INCIDENT_LIFECYCLE_KEYS,
  INCIDENT_STATUSES,
  MAINTENANCE_STATUSES,
  type IncidentLifecycleValue,
} from "../status-labels";

type IncidentItem = ListStatusIncidentsResponse["incidents"][number];

export interface StatusUpdateDialogProps {
  incident: IncidentItem | null;
  busy: boolean;
  onClose: () => void;
  onPost: (input: {
    incidentId: string;
    status: IncidentLifecycleValue;
    body: string;
  }) => Promise<void>;
}

export function StatusUpdateDialog({
  incident,
  busy,
  onClose,
  onPost,
}: StatusUpdateDialogProps) {
  const { t } = useTranslation("quills");
  const options =
    incident?.kind === "maintenance" ? MAINTENANCE_STATUSES : INCIDENT_STATUSES;
  const statusItems = options.map((s) => ({
    value: s,
    label: t(INCIDENT_LIFECYCLE_KEYS[s]),
  }));
  const [status, setStatus] = useState<IncidentLifecycleValue>(
    (incident?.status as IncidentLifecycleValue) ?? options[0],
  );
  const [body, setBody] = useState("");

  if (!incident) return null;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogPopup className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {t("content-admin.status.incidents.postUpdateTitle")}
          </DialogTitle>
        </DialogHeader>
        <DialogPanel className="flex flex-col gap-3">
          <div className="space-y-1">
            <Label htmlFor="st-upd-status">
              {t("content-admin.status.incidents.statusLabel")}
            </Label>
            <Select
              items={statusItems}
              value={status}
              onValueChange={(v) =>
                setStatus((v as IncidentLifecycleValue) ?? options[0])
              }
            >
              <SelectTrigger id="st-upd-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {statusItems.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="st-upd-body">
              {t("content-admin.status.incidents.messageLabel")}
            </Label>
            <Textarea
              id="st-upd-body"
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={t(
                "content-admin.status.incidents.updatePlaceholder",
              )}
            />
          </div>
        </DialogPanel>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose}>
            {t("content-admin.common.cancel")}
          </Button>
          <Button
            type="button"
            disabled={!body.trim() || busy}
            loading={busy}
            onClick={() =>
              void onPost({
                incidentId: incident.id,
                status,
                body: body.trim(),
              })
            }
          >
            {t("content-admin.status.incidents.postUpdate")}
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
