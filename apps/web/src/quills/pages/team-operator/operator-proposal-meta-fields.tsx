import { useTranslation } from "react-i18next";
import {
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from "../../ui/upstream";
import type {
  OperatorProposalAction,
  OperatorProposalTarget,
} from "./operator-api-types";
import {
  getTargetIdPlaceholder,
  type ProposalFormState,
} from "./operator-proposal-helpers";
import {
  OPERATOR_PROPOSAL_ACTION_KEY,
  OPERATOR_PROPOSAL_TARGET_KEY,
} from "./operator-types";

const TARGETS: readonly OperatorProposalTarget[] = [
  "kb_article",
  "agent_skill",
  "assistant_guidance",
];
const ACTIONS: readonly OperatorProposalAction[] = [
  "create",
  "update",
  "disable",
];

function isTarget(value: string | null): value is OperatorProposalTarget {
  return (
    value === "kb_article" ||
    value === "agent_skill" ||
    value === "assistant_guidance"
  );
}

function isAction(value: string | null): value is OperatorProposalAction {
  return value === "create" || value === "update" || value === "disable";
}

export interface OperatorProposalMetaFieldsProps {
  id: string;
  form: ProposalFormState;
  onPatch: (patch: Partial<ProposalFormState>) => void;
}

export function OperatorProposalMetaFields({
  id,
  form,
  onPatch,
}: OperatorProposalMetaFieldsProps) {
  const { t } = useTranslation("quills");
  const targetItems = TARGETS.map((value) => ({
    value,
    label: t(OPERATOR_PROPOSAL_TARGET_KEY[value]),
  }));
  const actionItems = ACTIONS.map((value) => ({
    value,
    label: t(OPERATOR_PROPOSAL_ACTION_KEY[value]),
  }));

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor={`${id}-target`}>
            {t("operator.dialog.targetLabel")}
          </Label>
          <Select
            items={targetItems}
            value={form.targetType}
            onValueChange={(value) => {
              if (isTarget(value)) onPatch({ targetType: value });
            }}
          >
            <SelectTrigger id={`${id}-target`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {targetItems.map((target) => (
                <SelectItem key={target.value} value={target.value}>
                  {target.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${id}-action`}>
            {t("operator.dialog.actionLabel")}
          </Label>
          <Select
            items={actionItems}
            value={form.action}
            onValueChange={(value) => {
              if (isAction(value)) onPatch({ action: value });
            }}
          >
            <SelectTrigger id={`${id}-action`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {actionItems.map((action) => (
                <SelectItem key={action.value} value={action.value}>
                  {action.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {form.action !== "create" ? (
        <div className="space-y-1">
          <Label htmlFor={`${id}-target-id`}>
            {t("operator.dialog.targetIdLabel")}
          </Label>
          <Input
            id={`${id}-target-id`}
            placeholder={getTargetIdPlaceholder(form.targetType)}
            value={form.targetId}
            onChange={(e) => onPatch({ targetId: e.target.value })}
          />
          <p className="text-xs text-muted-foreground">
            {t("operator.dialog.targetIdHelp")}
          </p>
        </div>
      ) : null}

      <div className="space-y-1">
        <Label htmlFor={`${id}-title`}>{t("operator.dialog.titleLabel")}</Label>
        <Input
          id={`${id}-title`}
          maxLength={200}
          placeholder={t("operator.dialog.titlePlaceholder")}
          value={form.title}
          onChange={(e) => onPatch({ title: e.target.value })}
        />
      </div>

      <div className="space-y-1">
        <Label htmlFor={`${id}-rationale`}>
          {t("operator.dialog.rationaleLabel")}
        </Label>
        <Textarea
          id={`${id}-rationale`}
          rows={2}
          maxLength={2000}
          placeholder={t("operator.dialog.rationalePlaceholder")}
          value={form.rationale}
          onChange={(e) => onPatch({ rationale: e.target.value })}
        />
      </div>
    </div>
  );
}
