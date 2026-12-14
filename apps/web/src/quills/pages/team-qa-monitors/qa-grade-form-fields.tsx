import type { UseFormReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Field, FieldLabel, Textarea } from "../../ui/upstream";
import { QaGradeCriteriaList } from "./qa-grade-criteria-list";
import { QaGradeTargetFields } from "./qa-grade-target-fields";
import {
  buildInitialGradeScores,
  type GradeDialogFormValues,
} from "./qa-scorecard-helpers";
import type { GradeDraftMap, QaScorecardItem } from "./qa-types";

export interface QaGradeFormFieldsProps {
  id: string;
  scorecards: QaScorecardItem[];
  first: QaScorecardItem | undefined;
  form: UseFormReturn<GradeDialogFormValues>;
}

export function QaGradeFormFields({
  id,
  scorecards,
  first,
  form,
}: QaGradeFormFieldsProps) {
  const { t } = useTranslation("quills");
  const drafts = form.watch("drafts") as GradeDraftMap;
  const selected =
    scorecards.find((s) => s.id === form.watch("scorecardId")) ?? first;
  const convError = form.formState.errors.conversationId?.message;

  const patchDraft = (
    criterionId: string,
    patch: Partial<{ score: number; rationale: string }>,
  ) => {
    const prev = drafts[criterionId] ?? { score: 100, rationale: "" };
    form.setValue("drafts", {
      ...drafts,
      [criterionId]: { ...prev, ...patch },
    });
  };

  return (
    <div className="space-y-4">
      <QaGradeTargetFields
        id={id}
        scorecards={scorecards}
        selectedId={selected?.id ?? ""}
        conversationId={form.watch("conversationId")}
        conversationError={convError ? String(convError) : undefined}
        onSelectScorecard={(nextId) => {
          form.setValue("scorecardId", nextId);
          form.setValue(
            "drafts",
            buildInitialGradeScores(scorecards.find((s) => s.id === nextId)),
          );
        }}
        onConversationIdChange={(value) =>
          form.setValue("conversationId", value, { shouldDirty: true })
        }
      />
      {selected ? (
        <QaGradeCriteriaList
          scorecard={selected}
          drafts={drafts}
          onScoreChange={(cid, score) => patchDraft(cid, { score })}
          onRationaleChange={(cid, rationale) => patchDraft(cid, { rationale })}
        />
      ) : null}
      <Field>
        <FieldLabel htmlFor={`${id}-summary`}>
          {t("qa-releases.qa.gradeDialog.summaryLabel")}
        </FieldLabel>
        <Textarea
          id={`${id}-summary`}
          rows={2}
          maxLength={2000}
          placeholder={t("qa-releases.qa.gradeDialog.summaryPlaceholder")}
          {...form.register("summary")}
        />
      </Field>
    </div>
  );
}
