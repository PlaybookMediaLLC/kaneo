import { useTranslation } from "react-i18next";
import { Badge, Input } from "../../ui/upstream";
import { clampNumber } from "./qa-constants";
import type { GradeDraftMap, QaScorecardItem } from "./qa-types";

export interface QaGradeCriteriaListProps {
  scorecard: QaScorecardItem;
  drafts: GradeDraftMap;
  onScoreChange: (criterionId: string, score: number) => void;
  onRationaleChange: (criterionId: string, rationale: string) => void;
}

export function QaGradeCriteriaList({
  scorecard,
  drafts,
  onScoreChange,
  onRationaleChange,
}: QaGradeCriteriaListProps) {
  const { t } = useTranslation("quills");
  return (
    <div className="space-y-2.5">
      <p className="text-xs font-medium text-muted-foreground">
        {t("qa-releases.qa.gradeDialog.scoresHeading")}
      </p>
      {scorecard.criteria.map((criterion) => {
        const entry = drafts[criterion.id] ?? { score: 100, rationale: "" };
        const passed = entry.score >= criterion.passThreshold;
        return (
          <div
            key={criterion.id}
            className="space-y-2 rounded-lg border border-border p-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-sm font-medium">{criterion.name}</span>
                  {criterion.critical ? (
                    <Badge variant="warning">
                      {t("qa-releases.qa.gradeDialog.criticalBadge")}
                    </Badge>
                  ) : null}
                  <Badge variant={passed ? "success" : "error"}>
                    {t("qa-releases.qa.gradeDialog.thresholdHint", {
                      threshold: criterion.passThreshold,
                    })}
                  </Badge>
                </div>
                {criterion.description ? (
                  <p className="text-xs text-muted-foreground">
                    {criterion.description}
                  </p>
                ) : null}
              </div>
              <Input
                type="number"
                min={0}
                max={100}
                aria-label={criterion.name}
                className="w-20 text-right tabular-nums"
                value={entry.score}
                onChange={(e) =>
                  onScoreChange(
                    criterion.id,
                    clampNumber(Number(e.target.value), 0, 100),
                  )
                }
              />
            </div>
            <Input
              aria-label={`${criterion.name} ${t("qa-releases.qa.gradeDialog.rationalePlaceholder")}`}
              placeholder={t("qa-releases.qa.gradeDialog.rationalePlaceholder")}
              maxLength={1000}
              value={entry.rationale}
              onChange={(e) => onRationaleChange(criterion.id, e.target.value)}
            />
          </div>
        );
      })}
    </div>
  );
}
