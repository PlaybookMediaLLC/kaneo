import { useId } from "react";
import { useTranslation } from "react-i18next";
import type { PortalProblem } from "../../core/types";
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
} from "../../ui/upstream";
import { QaGradeFormFields } from "./qa-grade-form-fields";
import {
  buildGradeSubmission,
  buildInitialGradeScores,
  type GradeDialogFormValues,
  gradeDialogSchema,
} from "./qa-scorecard-helpers";
import type {
  GradeConversationValues,
  GradeCriterionDraft,
  GradeDraftMap,
  QaScorecardItem,
} from "./qa-types";

export type { GradeConversationValues, GradeCriterionDraft };

export interface QaGradeDialogProps {
  open: boolean;
  scorecards: QaScorecardItem[];
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: GradeConversationValues) => Promise<PortalProblem | void>;
}

export function QaGradeDialog({
  open,
  scorecards,
  onOpenChange,
  onSubmit,
}: QaGradeDialogProps) {
  const { t } = useTranslation("quills");
  const id = useId();
  const first = scorecards[0];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("qa-releases.qa.gradeDialog.title")}</DialogTitle>
          <DialogDescription>
            {t("qa-releases.qa.gradeDialog.description")}
          </DialogDescription>
        </DialogHeader>
        <DialogPanel>
          {scorecards.length === 0 ? (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                {t("qa-releases.qa.gradeDialog.noScorecards")}
              </p>
              <DialogFooter className="border-0 p-0">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onOpenChange(false)}
                >
                  {t("qa-releases.common.cancel")}
                </Button>
              </DialogFooter>
            </div>
          ) : open ? (
            <PortalForm<GradeDialogFormValues>
              key={first?.id ?? "empty"}
              schema={gradeDialogSchema}
              defaultValues={{
                scorecardId: first?.id ?? "",
                conversationId: "",
                summary: "",
                drafts: buildInitialGradeScores(first),
              }}
              submitKey="qa-releases.qa.gradeDialog.submit"
              className="max-w-none gap-4 py-0"
              onSubmit={(values) => {
                const selected =
                  scorecards.find((s) => s.id === values.scorecardId) ?? first;
                if (!selected) return Promise.resolve();
                return onSubmit(
                  buildGradeSubmission(
                    selected,
                    values.conversationId,
                    values.summary,
                    values.drafts as GradeDraftMap,
                  ),
                );
              }}
              footer={(form) => (
                <DialogFooter className="ms-auto border-0 p-0">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={form.formState.isSubmitting}
                    onClick={() => onOpenChange(false)}
                  >
                    {t("qa-releases.common.cancel")}
                  </Button>
                </DialogFooter>
              )}
            >
              {(form) => (
                <QaGradeFormFields
                  id={id}
                  scorecards={scorecards}
                  first={first}
                  form={form}
                />
              )}
            </PortalForm>
          ) : null}
        </DialogPanel>
      </DialogPopup>
    </Dialog>
  );
}
