import type { Translate } from "./rule-labels";
import type { WorkflowPreviewResult } from "../settings-conversations-workflows/workflow-api-types";
import { keyedItems } from "./keyed-items";
import { X } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { usePreviewWorkflow } from "../../hooks/team/use-preview-workflow";
import { useTeamRuntime } from "../../team/runtime";
import { TeamStateView } from "../../team/team-state-view";
import { IconButton } from "../../ui/inbox/icon-button";
import { PropertySelect } from "../../ui/inbox/property-select";
import { Input, Label } from "../../ui/upstream";
import {
  WORKFLOW_TRIGGER_KEYS,
  WORKFLOW_TRIGGERS,
} from "../settings-conversations-workflows/workflow-labels";
import { blocksToGraph } from "./graph-builder";
import { previewPath } from "./preview-path";
import { createBlock, type RuleDraft } from "./rule-draft";
import { actionLabel, triggerLabel } from "./rule-labels";
import type { RuleOptions } from "./rule-options";
import { RuleSteps } from "./rule-steps";

export interface RuleBuilderProps {
  draft: RuleDraft;
  workflowId: string;
  options: RuleOptions;
  onChange?: (draft: RuleDraft) => void;
  errors: Map<string, string>;
  nameError: boolean;
  conversation?: { id: string; name: string };
  clearPreview: () => void;
}

export function RuleBuilder({
  draft,
  workflowId,
  options,
  onChange,
  errors,
  nameError,
  conversation,
  clearPreview,
}: RuleBuilderProps) {
  const { t } = useTranslation("quills");
  const { workspaceId, viewer } = useTeamRuntime();
  const nameId = useId();
  const graph = blocksToGraph(draft.graph);
  const atLimit = graph.nodes.length >= 100;
  const links = draft.triggerType.startsWith("link.");
  const triggers = WORKFLOW_TRIGGERS.filter(
    (trigger) => links || !trigger.startsWith("link."),
  );
  const preview = usePreviewWorkflow(
    {
      param: { workspaceId, workflowId },
      query: { conversationId: conversation?.id ?? "" },
    },
    viewer,
  );
  const result =
    preview.isSuccess && !preview.isFetching ? preview.data : undefined;
  const trace = result ? previewPath(draft.graph.blocks, result) : undefined;
  return (
    <div className="space-y-6">
      {conversation &&
        renderPreview(
          { conversation, options, clearPreview },
          preview,
          t,
          trace,
        )}
      {onChange && (
        <div className="grid gap-2">
          <Label htmlFor={nameId}>{t("automation.name")}</Label>
          <Input
            id={nameId}
            maxLength={120}
            required
            placeholder={t("support-ops.workflows.workflowNamePlaceholder")}
            value={draft.name}
            aria-invalid={nameError}
            aria-describedby={nameError ? nameId + "-error" : undefined}
            onChange={(e) => onChange({ ...draft, name: e.target.value })}
          />
          {nameError && (
            <p
              className="text-sm text-destructive"
              role="alert"
              id={nameId + "-error"}
            >
              {t("automation.nameError")}
            </p>
          )}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-sm font-semibold">
          {t("support-ops.workflows.nodeTypes.trigger")}
        </h2>
        {onChange ? (
          <PropertySelect
            label={t("support-ops.workflows.triggerLabel")}
            value={draft.triggerType}
            options={triggers.map((value) => ({
              value,
              label: t(WORKFLOW_TRIGGER_KEYS[value]),
            }))}
            onChange={(value) => {
              const triggerType = triggers.find((type) => type === value);
              if (triggerType) onChange({ ...draft, triggerType });
            }}
          />
        ) : (
          <p className="text-sm">{triggerLabel(draft.triggerType, t)}</p>
        )}
      </div>
      <RuleSteps
        blocks={draft.graph.blocks}
        links={links}
        options={options}
        errors={errors}
        preview={trace}
        atLimit={atLimit}
        makeBlock={(type) => createBlock(type, graph)}
        onChange={
          onChange
            ? (blocks) =>
                onChange({ ...draft, graph: { ...draft.graph, blocks } })
            : undefined
        }
      />
      {atLimit && (
        <p className="text-xs text-muted-foreground">
          {t("automation.stepLimit")}
        </p>
      )}
    </div>
  );
}

function renderPreview(
  {
    conversation,
    options,
    clearPreview,
  }: Pick<RuleBuilderProps, "options" | "clearPreview"> & {
    conversation: { id: string; name: string };
  },
  preview: ReturnType<typeof usePreviewWorkflow>,
  t: Translate,
  trace?: ReturnType<typeof previewPath>,
) {
  const result =
    preview.isSuccess && !preview.isFetching ? preview.data : undefined;
  return (
    <section
      className="space-y-2 rounded-lg border p-4 text-sm"
      aria-live="polite"
    >
      <div className="flex items-center gap-2">
        <h2 className="min-w-0 flex-1 truncate font-semibold">
          {t("automation.previewTitle", {
            name: preview.error
              ? t("automation.unavailable")
              : conversation.name,
          })}
        </h2>
        <IconButton label={t("automation.clearPreview")} onClick={clearPreview}>
          <X />
        </IconButton>
      </div>
      <p className="text-xs text-muted-foreground">
        {t("automation.testHelp")}
      </p>
      <TeamStateView
        loading={preview.isFetching}
        problem={preview.error}
        onRetry={() => void preview.refetch()}
      >
        {result && (
          <>
            <p>
              {result.status === "completed"
                ? t("support-ops.workflows.inspector.previewCompleted")
                : t("support-ops.workflows.inspector.previewHalted")}
            </p>
            {previewActions(result, options, t)}
            {trace?.ambiguous && (
              <p className="text-xs text-muted-foreground">
                {t("automation.ambiguous")}
              </p>
            )}
          </>
        )}
      </TeamStateView>
    </section>
  );
}

function previewActions(
  result: WorkflowPreviewResult,
  options: RuleOptions,
  t: Translate,
) {
  return result.actions.length ? (
    <ol className="list-inside list-decimal">
      {keyedItems(result.actions).map(({ item: action, key }) => (
        <li key={key}>{actionLabel(action, options, t)}</li>
      ))}
    </ol>
  ) : (
    <p>{t("support-ops.workflows.inspector.previewNoActions")}</p>
  );
}
