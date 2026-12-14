import { Pause, Play, Save } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type {
  AutomationWorkflow,
  WorkflowTriggerType,
} from "./workflow-api-types";
import { PortalSelectContent } from "../../ui/portal-select-content";
import {
  Button,
  Input,
  Select,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
  StatusBadge,
} from "../../ui/upstream";
import type { MacroActionOptions } from "../settings-conversations-macros/macro-action-row";
import { WorkflowDagEditor } from "./workflow-dag-editor";
import { WorkflowInspectorTabs } from "./workflow-inspector-tabs";
import { WORKFLOW_TRIGGER_KEYS, WORKFLOW_TRIGGERS } from "./workflow-labels";
import { fromApiGraph, toApiGraph, type EditableGraph } from "./workflow-types";

export interface WorkflowEditorShellProps {
  workspaceId: string;
  workflow: AutomationWorkflow;
  options: MacroActionOptions;
  canManage: boolean;
  saving: boolean;
  busy: boolean;
  onSave: (payload: {
    name: string;
    triggerType: WorkflowTriggerType;
    graph: ReturnType<typeof toApiGraph>;
  }) => Promise<void>;
  onPublish: () => void;
  onPause: () => void;
  onVersionRestored: () => void;
}

function resolveTriggerType(value: string): WorkflowTriggerType {
  return WORKFLOW_TRIGGERS.includes(value as WorkflowTriggerType)
    ? (value as WorkflowTriggerType)
    : "message.created";
}

function WorkflowStatusActions({
  status,
  nameValid,
  saving,
  busy,
  onSave,
  onPublish,
  onPause,
}: {
  status: AutomationWorkflow["status"];
  nameValid: boolean;
  saving: boolean;
  busy: boolean;
  onSave: () => void;
  onPublish: () => void;
  onPause: () => void;
}) {
  const { t } = useTranslation("quills");
  return (
    <div className="flex items-center gap-2">
      <Button
        type="button"
        size="sm"
        disabled={saving || !nameValid}
        loading={saving}
        onClick={onSave}
      >
        <Save className="size-3.5" />
        {saving
          ? t("support-ops.workflows.savingChanges")
          : t("support-ops.workflows.saveChanges")}
      </Button>
      {status === "live" ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={onPause}
        >
          <Pause className="size-3.5" />
          {t("support-ops.workflows.pause")}
        </Button>
      ) : (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={onPublish}
        >
          <Play className="size-3.5" />
          {t("support-ops.workflows.publish")}
        </Button>
      )}
    </div>
  );
}

function WorkflowEditorHeader({
  name,
  triggerType,
  status,
  dirty,
  canManage,
  saving,
  busy,
  onNameChange,
  onTriggerChange,
  onSave,
  onPublish,
  onPause,
}: {
  name: string;
  triggerType: WorkflowTriggerType;
  status: AutomationWorkflow["status"];
  dirty: boolean;
  canManage: boolean;
  saving: boolean;
  busy: boolean;
  onNameChange: (next: string) => void;
  onTriggerChange: (next: WorkflowTriggerType) => void;
  onSave: () => void;
  onPublish: () => void;
  onPause: () => void;
}) {
  const { t } = useTranslation("quills");
  const triggerItems = WORKFLOW_TRIGGERS.map((trigger) => ({
    value: trigger,
    label: t(WORKFLOW_TRIGGER_KEYS[trigger]),
  }));

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
        <Input
          size="sm"
          value={name}
          disabled={!canManage}
          aria-label={t("support-ops.workflows.workflowNameLabel")}
          onChange={(e) => onNameChange(e.target.value)}
          className="min-w-52 max-w-xs font-medium"
        />
        <Select
          items={triggerItems}
          value={triggerType}
          disabled={!canManage}
          onValueChange={(next) => {
            if (next) onTriggerChange(next as WorkflowTriggerType);
          }}
        >
          <SelectTrigger
            size="sm"
            aria-label={t("support-ops.workflows.triggerLabel")}
            className="min-w-56"
          >
            <SelectValue>
              {(current: WorkflowTriggerType | null) =>
                current ? t(WORKFLOW_TRIGGER_KEYS[current]) : ""
              }
            </SelectValue>
          </SelectTrigger>
          <PortalSelectContent>
            <SelectGroup>
              {triggerItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </PortalSelectContent>
        </Select>
        {dirty ? (
          <StatusBadge tone="warning">
            {t("support-ops.workflows.dag.unsavedChanges")}
          </StatusBadge>
        ) : null}
      </div>
      {canManage ? (
        <WorkflowStatusActions
          status={status}
          nameValid={Boolean(name.trim())}
          saving={saving}
          busy={busy}
          onSave={onSave}
          onPublish={onPublish}
          onPause={onPause}
        />
      ) : null}
    </div>
  );
}

export function WorkflowEditorShell({
  workspaceId,
  workflow,
  options,
  canManage,
  saving,
  busy,
  onSave,
  onPublish,
  onPause,
  onVersionRestored,
}: WorkflowEditorShellProps) {
  const [name, setName] = useState(workflow.name);
  const [triggerType, setTriggerType] = useState<WorkflowTriggerType>(() =>
    resolveTriggerType(workflow.triggerType),
  );
  const [graph, setGraph] = useState<EditableGraph>(() =>
    fromApiGraph(workflow.graph),
  );
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setName(workflow.name);
    setTriggerType(resolveTriggerType(workflow.triggerType));
    setGraph(fromApiGraph(workflow.graph));
    setDirty(false);
  }, [workflow]);

  const handleSave = async () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    await onSave({ name: trimmed, triggerType, graph: toApiGraph(graph) });
    setDirty(false);
  };

  return (
    <div className="space-y-6 rounded-2xl border bg-card/50 p-5">
      <WorkflowEditorHeader
        name={name}
        triggerType={triggerType}
        status={workflow.status}
        dirty={dirty}
        canManage={canManage}
        saving={saving}
        busy={busy}
        onNameChange={(next) => {
          setName(next);
          setDirty(true);
        }}
        onTriggerChange={(next) => {
          setTriggerType(next);
          setDirty(true);
        }}
        onSave={() => void handleSave()}
        onPublish={onPublish}
        onPause={onPause}
      />
      <WorkflowDagEditor
        key={workflow.id}
        graph={graph}
        triggerType={triggerType}
        options={options}
        readOnly={!canManage}
        onChange={(next) => {
          setGraph(next);
          setDirty(true);
        }}
      />
      <WorkflowInspectorTabs
        workspaceId={workspaceId}
        workflowId={workflow.id}
        canManage={canManage}
        onVersionRestored={onVersionRestored}
      />
    </div>
  );
}
