import { useId } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import type { PortalProblem } from "../../core/types";
import { useCreateOperatorProposal } from "../../hooks/team/use-create-operator-proposal";
import { useTeamRuntime } from "../../team/runtime";
import { PortalForm } from "../../ui/portal-form";
import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
  toast,
} from "../../ui/upstream";
import { OperatorProposalFields } from "./operator-proposal-fields";
import {
  buildInitialProposalForm,
  buildProposalDiffAfter,
  isProposalFormValid,
  type ProposalFormState,
  resolveProposalErrorKey,
} from "./operator-proposal-helpers";
import { OperatorProposalMetaFields } from "./operator-proposal-meta-fields";
import type { ProposalDraftSeed } from "./operator-types";

const schema = z
  .object({
    targetType: z.enum(["kb_article", "agent_skill", "assistant_guidance"]),
    action: z.enum(["create", "update", "disable"]),
    targetId: z.string(),
    title: z.string().trim().min(1).max(200),
    rationale: z.string().trim().min(1).max(2000),
    kbTitle: z.string(),
    kbDescription: z.string(),
    kbContent: z.string(),
    kbPublished: z.boolean(),
    skillName: z.string(),
    skillWhenToUse: z.string(),
    skillInstructions: z.string(),
    skillEnabled: z.boolean(),
    guidanceName: z.string(),
    guidanceAppliesWhen: z.string(),
    guidanceInstruction: z.string(),
    guidanceAgent: z.enum(["agent", "copilot"]),
    guidanceEnabled: z.boolean(),
    threadId: z.string().optional(),
    evidenceRefs: z.array(
      z.object({
        kind: z.enum([
          "qa_evaluation",
          "feedback_signal",
          "knowledge_suggestion",
          "spike",
          "conversation",
          "kb_article",
          "agent_skill",
          "assistant_guidance",
        ]),
        id: z.string(),
        label: z.string(),
        detail: z.string().optional(),
      }),
    ),
  })
  .refine((val) => isProposalFormValid(val));

export interface OperatorProposalDialogProps {
  workspaceId: string;
  open: boolean;
  seed: ProposalDraftSeed | null;
  onOpenChange: (open: boolean) => void;
  onCreated: () => void;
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
  const createProposal = useCreateOperatorProposal(viewer);

  const handleSubmit = async (
    values: ProposalFormState,
  ): Promise<PortalProblem | void> => {
    try {
      await createProposal.mutateAsync({
        param: { workspaceId },
        json: {
          ...(values.threadId ? { threadId: values.threadId } : {}),
          targetType: values.targetType,
          ...(values.action !== "create"
            ? { targetId: values.targetId.trim() }
            : {}),
          action: values.action,
          title: values.title.trim(),
          rationale: values.rationale.trim(),
          diffAfter: buildProposalDiffAfter(values),
          ...(values.evidenceRefs.length > 0
            ? { evidenceRefs: values.evidenceRefs }
            : {}),
        },
      });
      toast.success(t("operator.proposals.createdToast"));
      onOpenChange(false);
      onCreated();
    } catch (error) {
      return {
        kind: "invalid",
        issues: [
          {
            path: "",
            message: t(resolveProposalErrorKey(error, values.targetType)),
          },
        ],
      };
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
        <DialogPanel>
          {open ? (
            <PortalForm<ProposalFormState>
              key={`${seed?.targetType ?? "default"}-${seed?.title ?? "new"}`}
              schema={schema}
              defaultValues={buildInitialProposalForm(seed)}
              submitKey="operator.dialog.submit"
              className="max-w-none gap-4 py-0"
              onSubmit={handleSubmit}
              footer={(form) => (
                <DialogFooter className="ms-auto border-0 p-0">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={form.formState.isSubmitting}
                    onClick={() => onOpenChange(false)}
                  >
                    {t("operator.dialog.cancel")}
                  </Button>
                </DialogFooter>
              )}
            >
              {(form) => {
                const values = form.watch();
                const patchForm = (patch: Partial<ProposalFormState>) => {
                  for (const [key, value] of Object.entries(patch)) {
                    form.setValue(
                      key as keyof ProposalFormState,
                      value as never,
                      { shouldDirty: true },
                    );
                  }
                };
                return (
                  <div className="space-y-4">
                    <OperatorProposalMetaFields
                      id={id}
                      form={values}
                      onPatch={patchForm}
                    />
                    <div className="space-y-2 border-t border-border pt-3">
                      <p className="text-xs font-medium text-foreground">
                        {t("operator.dialog.fieldsHeading")}
                      </p>
                      <OperatorProposalFields
                        id={id}
                        form={values}
                        onPatch={patchForm}
                      />
                    </div>
                  </div>
                );
              }}
            </PortalForm>
          ) : null}
        </DialogPanel>
      </DialogPopup>
    </Dialog>
  );
}
