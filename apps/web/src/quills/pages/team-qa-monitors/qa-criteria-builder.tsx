import { Plus, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  Button,
  Checkbox,
  Field,
  FieldLabel,
  Input,
  Label,
} from "../../ui/upstream";
import { clampNumber } from "./qa-constants";

export interface CriterionDraft {
  key: string;
  id: string;
  name: string;
  description: string;
  weight: number;
  passThreshold: number;
  critical: boolean;
}

export interface QaCriteriaBuilderProps {
  criteria: CriterionDraft[];
  onChange: (next: CriterionDraft[]) => void;
}

export function createEmptyCriterion(seed: number): CriterionDraft {
  return {
    key: `crit_${seed}`,
    id: "",
    name: "",
    description: "",
    weight: 25,
    passThreshold: 75,
    critical: false,
  };
}

function CriterionEditorRow({
  criterion,
  canRemove,
  onUpdate,
  onRemove,
}: {
  criterion: CriterionDraft;
  canRemove: boolean;
  onUpdate: (patch: Partial<CriterionDraft>) => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation("quills");
  const prefix = `criterion-${criterion.key}`;

  return (
    <div className="space-y-3 rounded-lg border border-border p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="grid flex-1 gap-3 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor={`${prefix}-name`}>
              {t("qa-releases.qa.scorecardDialog.criterionName")}
            </FieldLabel>
            <Input
              id={`${prefix}-name`}
              required
              maxLength={120}
              placeholder={t(
                "qa-releases.qa.scorecardDialog.criterionNamePlaceholder",
              )}
              value={criterion.name}
              onChange={(e) => onUpdate({ name: e.target.value })}
            />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field>
              <FieldLabel htmlFor={`${prefix}-weight`}>
                {t("qa-releases.qa.scorecardDialog.criterionWeight")}
              </FieldLabel>
              <Input
                id={`${prefix}-weight`}
                type="number"
                min={1}
                max={100}
                value={criterion.weight}
                onChange={(e) =>
                  onUpdate({
                    weight: clampNumber(Number(e.target.value), 1, 100),
                  })
                }
              />
            </Field>
            <Field>
              <FieldLabel htmlFor={`${prefix}-threshold`}>
                {t("qa-releases.qa.scorecardDialog.criterionThreshold")}
              </FieldLabel>
              <Input
                id={`${prefix}-threshold`}
                type="number"
                min={0}
                max={100}
                value={criterion.passThreshold}
                onChange={(e) =>
                  onUpdate({
                    passThreshold: clampNumber(Number(e.target.value), 0, 100),
                  })
                }
              />
            </Field>
          </div>
        </div>
        {canRemove ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            aria-label={t("qa-releases.qa.scorecardDialog.removeCriterion")}
            onClick={onRemove}
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
          </Button>
        ) : null}
      </div>
      <Field>
        <FieldLabel htmlFor={`${prefix}-desc`}>
          {t("qa-releases.qa.scorecardDialog.criterionDescription")}
        </FieldLabel>
        <Input
          id={`${prefix}-desc`}
          maxLength={500}
          placeholder={t(
            "qa-releases.qa.scorecardDialog.criterionDescriptionPlaceholder",
          )}
          value={criterion.description}
          onChange={(e) => onUpdate({ description: e.target.value })}
        />
      </Field>
      <div className="flex items-center gap-2 text-xs">
        <Checkbox
          id={`${prefix}-critical`}
          checked={criterion.critical}
          onCheckedChange={(checked) =>
            onUpdate({ critical: checked === true })
          }
        />
        <Label
          htmlFor={`${prefix}-critical`}
          className="cursor-pointer text-xs font-normal"
        >
          {t("qa-releases.qa.scorecardDialog.criterionCritical")}
        </Label>
      </div>
    </div>
  );
}

export function QaCriteriaBuilder({
  criteria,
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
      {criteria.map((criterion) => (
        <CriterionEditorRow
          key={criterion.key}
          criterion={criterion}
          canRemove={criteria.length > 1}
          onUpdate={(patch) => handleUpdate(criterion.key, patch)}
          onRemove={() => handleRemove(criterion.key)}
        />
      ))}
    </div>
  );
}
