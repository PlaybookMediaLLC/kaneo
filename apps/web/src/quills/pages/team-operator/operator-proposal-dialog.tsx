import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import type {
  OperatorProposalAction,
  OperatorProposalTarget,
} from "../../api/team/operator";
import { useCreateOperatorProposal } from "../../hooks/team/use-operator";
import { useTeamRuntime } from "../../team/runtime";
import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
  toast,
} from "../../ui/upstream";
import { OperatorProposalFields } from "./operator-proposal-fields";
import {
  buildInitialProposalForm,
  buildProposalDiffAfter,
  getTargetIdPlaceholder,
  isProposalFormValid,
  type ProposalFormState,
  resolveProposalErrorKey,
} from "./operator-proposal-helpers";
import type { ProposalDraftSeed } from "./operator-types";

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

export interface OperatorProposalDialogProps {
  workspaceId: string;
  open: boolean;
  seed: ProposalDraftSeed | null;
  onOpenChange: (open: boolean) => void;
  onCreated: () => void;
}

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

function ProposalMetaFields({
  id,
  form,
  onPatch,
}: {
  id: string;
  form: ProposalFormState;
  onPatch: (patch: Partial<ProposalFormState>) => void;
}) {
  const { t } = useTranslation("quills");
  const targetItems = TARGETS.map((value) => ({
    value,
    label: t(`operator.proposals.targets.${value}`),
  }));
  const actionItems = ACTIONS.map((value) => ({
    value,
    label: t(`operator.proposals.actions.${value}`),
  }));
  return (
    <>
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
          <p className="text-[11px] text-muted-foreground">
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
    </>
  );
}

export function OperatorProposalDialog({
  workspaceId,
  open,
  seed,
  onOpenChange,
  onCreated,
}: OperatorProposalDialogProps) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();
  const id = useId();
  const [form, setForm] = useState<ProposalFormState>(() =>
    buildInitialProposalForm(seed),
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const createProposal = useCreateOperatorProposal(viewer);

  useEffect(() => {
    if (open) {
      setForm(buildInitialProposalForm(seed));
      setErrorMsg(null);
    }
  }, [open, seed]);

  const patchForm = (patch: Partial<ProposalFormState>) => {
    setForm((prev) => ({ ...prev, ...patch }));
  };

  const canSubmit = isProposalFormValid(form) && !createProposal.isPending;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    setErrorMsg(null);
    try {
      await createProposal.mutateAsync({
        param: { workspaceId },
        json: {
          ...(form.threadId ? { threadId: form.threadId } : {}),
          targetType: form.targetType,
          ...(form.action !== "create"
            ? { targetId: form.targetId.trim() }
            : {}),
          action: form.action,
          title: form.title.trim(),
          rationale: form.rationale.trim(),
          diffAfter: buildProposalDiffAfter(form),
          ...(form.evidenceRefs.length > 0
            ? { evidenceRefs: form.evidenceRefs }
            : {}),
        },
      });
      toast.success(t("operator.proposals.createdToast"));
      onOpenChange(false);
      onCreated();
    } catch (error) {
      setErrorMsg(t(resolveProposalErrorKey(error, form.targetType)));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("operator.dialog.title")}</DialogTitle>
          <DialogDescription>
            {t("operator.dialog.description")}
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="flex min-h-0 flex-1 flex-col"
        >
          <DialogPanel className="space-y-4">
            {errorMsg ? (
              <p role="alert" className="text-xs text-destructive">
                {errorMsg}
              </p>
            ) : null}
            <ProposalMetaFields id={id} form={form} onPatch={patchForm} />
            <div className="space-y-2 border-t border-border pt-3">
              <p className="text-xs font-medium text-foreground">
                {t("operator.dialog.fieldsHeading")}
              </p>
              <OperatorProposalFields id={id} form={form} onPatch={patchForm} />
            </div>
          </DialogPanel>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={createProposal.isPending}
              onClick={() => onOpenChange(false)}
            >
              {t("operator.dialog.cancel")}
            </Button>
            <Button type="submit" size="sm" disabled={!canSubmit}>
              {createProposal.isPending
                ? t("operator.dialog.submitting")
                : t("operator.dialog.submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogPopup>
    </Dialog>
  );
}
