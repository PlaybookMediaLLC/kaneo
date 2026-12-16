import type { Translate } from "./rule-labels";
import { Filter, GitBranch, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "../../ui/upstream";
import { WorkflowActionEditor } from "../settings-conversations-workflows/workflow-action-editor";
import { ConditionEditor } from "./condition-editor";
import type { Block } from "./graph-builder";
import { unconditional, type PreviewPath } from "./preview-path";
import { actionLabel, conditionLabel } from "./rule-labels";
import type { RuleOptions } from "./rule-options";
import { RuleStep } from "./rule-step";
import { TeammatePicker } from "./teammate-picker";

export interface RuleStepsProps {
  blocks: Block[];
  links: boolean;
  options: RuleOptions;
  preview?: PreviewPath;
  errors: Map<string, string>;
  onChange?: (blocks: Block[]) => void;
  makeBlock?: (type: Block["type"]) => Block;
  atLimit: boolean;
}

export function RuleSteps(props: RuleStepsProps) {
  const { t } = useTranslation("quills");
  const { blocks, onChange, preview, errors, makeBlock, atLimit } = props;
  const add = (type: Block["type"]) => {
    if (makeBlock) onChange?.([...blocks, makeBlock(type)]);
  };
  return (
    <div className="min-w-0 space-y-4">
      <ol className="space-y-5">
        {blocks.map((block, index) => {
          const replace = (next: Block) =>
            onChange?.(
              blocks.map((item) => (item.id === next.id ? next : item)),
            );
          const step = {
            block,
            index,
            blocks,
            onChange,
            preview,
            error: errors.get(block.id),
          };
          return (
            <RuleStep key={block.id} {...step}>
              {renderBlock(block, replace, props, t)}
            </RuleStep>
          );
        })}
      </ol>
      {!blocks.length && (
        <p className="text-xs text-muted-foreground">
          {t("support-ops.workflows.dag.noOutgoing")}
        </p>
      )}
      {onChange && blocks.at(-1)?.type !== "branch" && (
        <div className="flex flex-wrap gap-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={atLimit}
            onClick={() => add("condition")}
          >
            <Filter />
            {t("support-ops.workflows.dag.addCondition")}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={atLimit}
            onClick={() => add("action")}
          >
            <Plus />
            {t("support-ops.workflows.dag.addAction")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={atLimit}
            onClick={() => add("branch")}
          >
            <GitBranch />
            {t("support-ops.workflows.dag.addBranch")}
          </Button>
        </div>
      )}
    </div>
  );
}

function renderBranch(
  block: Extract<Block, { type: "branch" }>,
  props: RuleStepsProps,
  replace: (next: Block) => void,
  t: Translate,
) {
  const { options, links, onChange, preview } = props;
  const filter = { options, links };
  return (
    <>
      <p className="text-xs text-muted-foreground">
        {t("automation.firstMatch")}
      </p>
      {block.paths.map((path, i) => {
        const update = (next: typeof path) =>
          replace({
            ...block,
            paths: block.paths.map((p) => (p.key === next.key ? next : p)),
          });
        const fallback = unconditional(path.condition);
        return (
          <div key={path.key} className="space-y-3 border-t pt-3">
            <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
              {fallback
                ? t("automation.else")
                : t("automation.if", { number: i + 1 })}
              {preview?.visited.get(block.id) === path.key && (
                <span className="text-xs text-success-foreground">
                  {t("automation.matched")}
                </span>
              )}
            </p>
            {!fallback &&
              (onChange ? (
                <ConditionEditor
                  {...filter}
                  condition={path.condition}
                  onChange={(condition) => update({ ...path, condition })}
                />
              ) : (
                <p className="text-sm wrap-anywhere">
                  {conditionLabel(path.condition, options, t)}
                </p>
              ))}
            <RuleSteps
              {...props}
              blocks={path.blocks}
              onChange={
                onChange ? (blocks) => update({ ...path, blocks }) : undefined
              }
            />
          </div>
        );
      })}
    </>
  );
}

function renderBlock(
  block: Block,
  replace: (next: Block) => void,
  props: RuleStepsProps,
  t: Translate,
) {
  const { links, options, onChange } = props;
  const filter = { links, options };
  if (block.type === "action") {
    const { action } = block;
    return onChange ? (
      <WorkflowActionEditor
        compact
        action={action}
        options={options}
        onChange={(next) => replace({ ...block, action: next })}
        teammatePicker={
          action.type === "assign_agent" && options.moreTeammates ? (
            <TeammatePicker
              value={action.principalId}
              items={options.teammates}
              onChange={(principalId) =>
                replace({
                  ...block,
                  action: { type: "assign_agent", principalId },
                })
              }
            />
          ) : undefined
        }
      />
    ) : (
      <p className="text-sm wrap-anywhere">{actionLabel(action, options, t)}</p>
    );
  }
  if (block.type === "condition")
    return onChange ? (
      <ConditionEditor
        {...filter}
        condition={block.condition}
        onChange={(condition) => replace({ ...block, condition })}
      />
    ) : (
      <p className="text-sm wrap-anywhere">
        {conditionLabel(block.condition, options, t)}
      </p>
    );
  return renderBranch(block, props, replace, t);
}
