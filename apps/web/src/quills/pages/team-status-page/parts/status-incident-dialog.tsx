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
  Input,
  Label,
  Switch,
  Textarea,
} from "../../../ui/upstream";
import type {
  ComponentStatusValue,
  IncidentImpactValue,
  IncidentLifecycleValue,
} from "../status-labels";
import { StatusAffectedPicker } from "./status-affected-picker";
import {
  IncidentKindTemplateRow,
  IncidentStatusImpactRow,
  NO_TEMPLATE,
} from "./status-incident-fields";

type TemplateItem = ListStatusTemplatesResponse["templates"][number];

export interface CreateIncidentPayload {
  kind: "incident" | "maintenance";
  title: string;
  status: IncidentLifecycleValue;
  impact?: IncidentImpactValue;
  impactOverride?: boolean;
  body: string;
  affectedComponents: Array<{
    componentId: string;
    componentStatus: ComponentStatusValue;
  }>;
  scheduledStartAt?: string;
  scheduledEndAt?: string;
  notifySubscribers: boolean;
  templateId?: string;
}

export interface StatusIncidentDialogProps {
  open: boolean;
  componentsTree: ListStatusComponentsResponse | undefined;
  templates: TemplateItem[];
  busy: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (payload: CreateIncidentPayload) => Promise<void>;
}

function flattenComponents(tree: ListStatusComponentsResponse | undefined) {
  return [
    ...(tree?.groups.flatMap((g) => g.components) ?? []),
    ...(tree?.ungrouped ?? []),
  ];
}

function buildPayload(input: {
  kind: "incident" | "maintenance";
  title: string;
  status: IncidentLifecycleValue;
  impact: IncidentImpactValue;
  body: string;
  startAt: string;
  endAt: string;
  notify: boolean;
  templateId: string;
  selected: Record<string, ComponentStatusValue>;
}): CreateIncidentPayload {
  return {
    kind: input.kind,
    title: input.title.trim(),
    status: input.status,
    body: input.body.trim(),
    affectedComponents: Object.entries(input.selected).map(
      ([componentId, componentStatus]) => ({ componentId, componentStatus }),
    ),
    ...(input.kind === "incident" && {
      impact: input.impact,
      impactOverride: true,
    }),
    ...(input.kind === "maintenance" && input.startAt
      ? { scheduledStartAt: new Date(input.startAt).toISOString() }
      : {}),
    ...(input.kind === "maintenance" && input.endAt
      ? { scheduledEndAt: new Date(input.endAt).toISOString() }
      : {}),
    notifySubscribers: input.notify,
    templateId: input.templateId === NO_TEMPLATE ? undefined : input.templateId,
  };
}

function toggleSelectedComponent(
  prev: Record<string, ComponentStatusValue>,
  id: string,
  checked: boolean,
  kind: "incident" | "maintenance",
): Record<string, ComponentStatusValue> {
  if (!checked) {
    const { [id]: _rm, ...rest } = prev;
    return rest;
  }
  return {
    ...prev,
    [id]: kind === "maintenance" ? "under_maintenance" : "degraded_performance",
  };
}

type IncidentDraft = Parameters<typeof buildPayload>[0];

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

function IncidentTitleBodyFields({
  title,
  body,
  notify,
  onTitleChange,
  onBodyChange,
  onNotifyChange,
}: {
  title: string;
  body: string;
  notify: boolean;
  onTitleChange: (value: string) => void;
  onBodyChange: (value: string) => void;
  onNotifyChange: (value: boolean) => void;
}) {
  const { t } = useTranslation("quills");
  return (
    <>
      <div className="space-y-1">
        <Label htmlFor="st-inc-title">
          {t("content-admin.status.incidents.titleLabel")}
        </Label>
        <Input
          id="st-inc-title"
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          placeholder={t("content-admin.status.incidents.titlePlaceholder")}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="st-inc-body">
          {t("content-admin.status.incidents.messageLabel")}
        </Label>
        <Textarea
          id="st-inc-body"
          rows={3}
          value={body}
          onChange={(e) => onBodyChange(e.target.value)}
          placeholder={t("content-admin.status.incidents.messagePlaceholder")}
        />
      </div>
      <div className="flex items-center justify-between">
        <Label htmlFor="st-inc-notify">
          {t("content-admin.status.incidents.notifyLabel")}
        </Label>
        <Switch
          id="st-inc-notify"
          checked={notify}
          onCheckedChange={onNotifyChange}
        />
      </div>
    </>
  );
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
  const allComponents = flattenComponents(componentsTree);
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
          <IncidentKindTemplateRow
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
          <IncidentStatusImpactRow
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
          <IncidentTitleBodyFields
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
            onClick={() => canSubmit && void onCreate(buildPayload(draft))}
          >
            {t("content-admin.status.incidents.publishAction")}
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
