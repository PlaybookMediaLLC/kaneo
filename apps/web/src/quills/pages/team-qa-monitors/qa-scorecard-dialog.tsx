import { useId } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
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
import { QaCriteriaBuilder } from "./qa-criteria-builder";
import {
  initialScorecardDraft,
  normalizeCriteria,
} from "./qa-scorecard-helpers";
import { QaScorecardMetaFields } from "./qa-scorecard-meta-fields";
import type {
  QaScorecardItem,
  ScorecardFormDraft,
  ScorecardFormValues,
} from "./qa-types";

export type { ScorecardFormValues };

const criterionSchema = z.object({
  key: z.string(),
  id: z.string(),
  name: z.string().trim().min(1).max(120),
  description: z.string().max(500),
  weight: z.number().min(1).max(100),
  passThreshold: z.number().min(0).max(100),
  critical: z.boolean(),
});

const schema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().max(1000),
  channels: z.array(z.string()),
  passThreshold: z.number().min(0).max(100),
  autoGrade: z.boolean(),
  enabled: z.boolean(),
  criteria: z.array(criterionSchema).min(1),
});

export interface QaScorecardDialogProps {
  open: boolean;
  scorecard: QaScorecardItem | null;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: ScorecardFormValues) => Promise<PortalProblem | void>;
}

export function QaScorecardDialog({
  open,
  scorecard,
  onOpenChange,
  onSubmit,
}: QaScorecardDialogProps) {
  const { t } = useTranslation("quills");
  const id = useId();
  const defaults = initialScorecardDraft(scorecard);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {scorecard
              ? t("qa-releases.qa.scorecardDialog.editTitle")
              : t("qa-releases.qa.scorecardDialog.createTitle")}
          </DialogTitle>
          <DialogDescription>
            {t("qa-releases.qa.scorecardDialog.description")}
          </DialogDescription>
        </DialogHeader>
        <DialogPanel>
          {open ? (
            <PortalForm<ScorecardFormDraft>
              key={scorecard?.id ?? "new"}
              schema={schema}
              defaultValues={defaults}
              submitKey="qa-releases.common.save"
              className="max-w-none gap-5 py-0"
              onSubmit={(values) =>
                onSubmit({
                  name: values.name.trim(),
                  description: values.description.trim() || null,
                  channels: values.channels,
                  passThreshold: values.passThreshold,
                  autoGrade: values.autoGrade,
                  enabled: values.enabled,
                  criteria: normalizeCriteria(values.criteria),
                })
              }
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
              {(form) => {
                const draft = form.watch();
                const nameError = form.formState.errors.name?.message;
                const rawCriteriaErrors = form.formState.errors.criteria;
                const criterionNameErrors = Array.isArray(rawCriteriaErrors)
                  ? draft.criteria.map((_, index) => {
                      const msg = rawCriteriaErrors[index]?.name?.message;
                      return msg ? String(msg) : undefined;
                    })
                  : [];
                const criteriaRootMessage =
                  !Array.isArray(rawCriteriaErrors) &&
                  rawCriteriaErrors?.message
                    ? String(rawCriteriaErrors.message)
                    : criterionNameErrors.some(Boolean)
                      ? t("ai-studio.qa.criterionNameRequiredSummary")
                      : undefined;
                const patchDraft = (patch: Partial<ScorecardFormDraft>) => {
                  for (const [key, value] of Object.entries(patch)) {
                    form.setValue(
                      key as keyof ScorecardFormDraft,
                      value as never,
                      {
                        shouldDirty: true,
                        shouldValidate: form.formState.isSubmitted,
                      },
                    );
                  }
                };
                return (
                  <div className="space-y-5">
                    <QaScorecardMetaFields
                      id={id}
                      draft={draft}
                      nameError={nameError ? String(nameError) : undefined}
                      onChange={patchDraft}
                    />
                    <QaCriteriaBuilder
                      criteria={draft.criteria}
                      criterionNameErrors={criterionNameErrors}
                      criteriaError={criteriaRootMessage}
                      onChange={(criteria) => patchDraft({ criteria })}
                    />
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
