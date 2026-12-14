import { Trash2 } from "lucide-react";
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
import type { CriterionDraft } from "./qa-types";

export interface QaCriterionCardProps {
  criterion: CriterionDraft;
  canRemove: boolean;
  nameError?: string;
  onUpdate: (patch: Partial<CriterionDraft>) => void;
  onRemove: () => void;
}

export function QaCriterionCard({
  criterion,
  canRemove,
  nameError,
  onUpdate,
  onRemove,
}: QaCriterionCardProps) {
  const { t } = useTranslation("quills");
  const prefix = `criterion-${criterion.key}`;

  return (
    <div className="space-y-3 rounded-lg border border-border p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="grid flex-1 gap-3 sm:grid-cols-2">
          <Field invalid={Boolean(nameError)}>
            <FieldLabel htmlFor={`${prefix}-name`}>
              {t("qa-releases.qa.scorecardDialog.criterionName")}
            </FieldLabel>
            <Input
              id={`${prefix}-name`}
              required
              maxLength={120}
              aria-invalid={Boolean(nameError)}
              placeholder={t(
                "qa-releases.qa.scorecardDialog.criterionNamePlaceholder",
              )}
              value={criterion.name}
              onChange={(e) => onUpdate({ name: e.target.value })}
            />
            {nameError ? (
              <p role="alert" className="text-xs text-destructive">
                {nameError}
              </p>
            ) : null}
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
