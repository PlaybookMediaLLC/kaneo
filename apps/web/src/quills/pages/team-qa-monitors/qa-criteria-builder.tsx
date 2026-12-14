import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "../../ui/upstream";
import { QaCriterionCard } from "./qa-criterion-card";
import { createEmptyCriterion } from "./qa-scorecard-helpers";
import type { CriterionDraft } from "./qa-types";

export interface QaCriteriaBuilderProps {
  criteria: CriterionDraft[];
  criterionNameErrors?: ReadonlyArray<string | undefined>;
  criteriaError?: string;
  onChange: (next: CriterionDraft[]) => void;
}

export function QaCriteriaBuilder({
  criteria,
  criterionNameErrors,
  criteriaError,
  onChange,
}: QaCriteriaBuilderProps) {
  const { t } = useTranslation("quills");

  const handleUpdate = (key: string, patch: Partial<CriterionDraft>) => {
    onChange(
      criteria.map((item) => (item.key === key ? { ...item, ...patch } : item)),
    );
  };

  const handleAdd = () => {
    if (criteria.length >= 30) return;
    onChange([...criteria, createEmptyCriterion(Date.now())]);
  };

  const handleRemove = (key: string) => {
    if (criteria.length <= 1) return;
    onChange(criteria.filter((item) => item.key !== key));
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">
          {t("qa-releases.qa.scorecardDialog.criteriaHeading")}
        </span>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={criteria.length >= 30}
          onClick={handleAdd}
        >
          <Plus className="size-3.5" aria-hidden="true" />
          {t("qa-releases.qa.scorecardDialog.addCriterion")}
        </Button>
      </div>
      {criteriaError ? (
        <p role="alert" className="text-xs text-destructive">
          {criteriaError}
        </p>
      ) : null}
      {criteria.map((criterion, index) => (
        <QaCriterionCard
          key={criterion.key}
          criterion={criterion}
          canRemove={criteria.length > 1}
          nameError={criterionNameErrors?.[index]}
          onUpdate={(patch) => handleUpdate(criterion.key, patch)}
          onRemove={() => handleRemove(criterion.key)}
        />
      ))}
    </div>
  );
}
