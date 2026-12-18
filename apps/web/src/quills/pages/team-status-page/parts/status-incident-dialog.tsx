import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { ListStatusComponentsResponse } from "../../../api/team/list-status-components";
import type { ListStatusTemplatesResponse } from "../../../api/team/list-status-templates";
import {
  Button,
  Dialog,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "../../../ui/upstream";
import {
  NO_TEMPLATE,
  buildIncidentPayload,
  toggleSelectedComponent,
  type CreateIncidentPayload,
  type IncidentDraft,
  type IncidentImpactValue,
} from "../status-labels";
import { StatusAffectedPicker } from "./status-affected-picker";
import { StatusIncidentKindRow } from "./status-incident-kind-row";
import { StatusIncidentStatusRow } from "./status-incident-status-row";
import { StatusIncidentTitleFields } from "./status-incident-title-fields";

export type { CreateIncidentPayload };

type TemplateItem = ListStatusTemplatesResponse["templates"][number];

export interface StatusIncidentDialogProps {
  open: boolean;
  componentsTree: ListStatusComponentsResponse | undefined;
  templates: TemplateItem[];
  busy: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (payload: CreateIncidentPayload) => Promise<void>;
}

function useIncidentDraft(
  firstComponentId: string | undefined,
  templates: TemplateItem[],
) {
  const [draft, setDraft] = useState<IncidentDraft>(() => ({
    kind: "incident",
    templateId: NO_TEMPLATE,
    title: "",
    status: "investigating",
    impact: "minor",
    body: "",
    startAt: "",
    endAt: "",
    notify: true,
    selected: firstComponentId
      ? { [firstComponentId]: "degraded_performance" }
      : {},
  }));

  const patch = (updates: Partial<IncidentDraft>) =>
    setDraft((prev) => ({ ...prev, ...updates }));

  const applyTemplate = (id: string) => {
    const tpl = templates.find((item) => item.id === id);
    if (!tpl) {
      patch({ templateId: id });
      return;
    }
    const isMaint = tpl.impact === "maintenance";
    patch({
      templateId: id,
      title: tpl.title,
      body: tpl.body,
      kind: isMaint ? "maintenance" : "incident",
      status: isMaint ? "scheduled" : "investigating",
      ...(isMaint ? {} : { impact: tpl.impact as IncidentImpactValue }),
      ...(tpl.componentIds.length > 0
        ? {
            selected: Object.fromEntries(
              tpl.componentIds.map((cid) => [cid, "degraded_performance"]),
            ),
          }
        : {}),
    });
  };

  return { draft, setDraft, patch, applyTemplate };
}

export function StatusIncidentDialog({
  open,
  componentsTree,
  templates,
  busy,
  onOpenChange,
  onCreate,
}: StatusIncidentDialogProps) {
  const { t } = useTranslation("quills");
  const allComponents = [
    ...(componentsTree?.groups.flatMap((g) => g.components) ?? []),
    ...(componentsTree?.ungrouped ?? []),
  ];
  const { draft, setDraft, patch, applyTemplate } = useIncidentDraft(
    allComponents[0]?.id,
    templates,
  );
  const canSubmit = Boolean(
    draft.title.trim() &&
    draft.body.trim() &&
    Object.keys(draft.selected).length > 0 &&
    !busy,
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {t("content-admin.status.incidents.createTitle")}
          </DialogTitle>
        </DialogHeader>
        <DialogPanel className="flex flex-col gap-3">
          <StatusIncidentKindRow
            kind={draft.kind}
            templateId={draft.templateId}
            templates={templates}
            onKindChange={(next) =>
              patch({
                kind: next,
                status: next === "maintenance" ? "scheduled" : "investigating",
              })
            }
            onTemplateChange={applyTemplate}
          />
          <StatusIncidentStatusRow
            kind={draft.kind}
            status={draft.status}
            impact={draft.impact}
            startAt={draft.startAt}
            endAt={draft.endAt}
            onStatusChange={(status) => patch({ status })}
            onImpactChange={(impact) => patch({ impact })}
            onStartAtChange={(startAt) => patch({ startAt })}
            onEndAtChange={(endAt) => patch({ endAt })}
          />
          <StatusIncidentTitleFields
            title={draft.title}
            body={draft.body}
            notify={draft.notify}
            onTitleChange={(title) => patch({ title })}
            onBodyChange={(body) => patch({ body })}
            onNotifyChange={(notify) => patch({ notify })}
          />
          <StatusAffectedPicker
            components={allComponents}
            selected={draft.selected}
            onToggle={(id, checked) =>
              setDraft((prev) => ({
                ...prev,
                selected: toggleSelectedComponent(
                  prev.selected,
                  id,
                  checked,
                  prev.kind,
                ),
              }))
            }
            onStatusChange={(id, cs) =>
              setDraft((prev) => ({
                ...prev,
                selected: { ...prev.selected, [id]: cs },
              }))
            }
          />
        </DialogPanel>
        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
          >
            {t("content-admin.common.cancel")}
          </Button>
          <Button
            type="button"
            disabled={!canSubmit}
            loading={busy}
            onClick={() =>
              canSubmit && void onCreate(buildIncidentPayload(draft))
            }
          >
            {t("content-admin.status.incidents.publishAction")}
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
