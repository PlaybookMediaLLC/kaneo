import { Lock } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { PortalSelectContent } from "../../ui/portal-select-content";
import {
  Input,
  Label,
  Select,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../ui/upstream";
import {
  DURATION_UNIT_KEYS,
  DURATION_UNITS,
  type DurationInputState,
  type DurationUnit,
} from "./sla-duration";

export interface SlaDurationFieldProps {
  label: string;
  value: DurationInputState;
  lockedNonEmpty: boolean;
  onChange: (next: DurationInputState) => void;
}

export function SlaDurationField({
  label,
  value,
  lockedNonEmpty,
  onChange,
}: SlaDurationFieldProps) {
  const { t } = useTranslation("quills");
  const inputId = useId();
  const unitItems = DURATION_UNITS.map((unit) => ({
    value: unit,
    label: t(DURATION_UNIT_KEYS[unit]),
  }));

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={inputId}>{label}</Label>
        {lockedNonEmpty ? (
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <Lock className="size-3" aria-hidden="true" />
            {t("support-ops.slas.targetLockedHint")}
          </span>
        ) : null}
      </div>
      <div className="flex items-center gap-2">
        <Input
          id={inputId}
          type="number"
          min={1}
          step={1}
          required={lockedNonEmpty}
          value={value.amount}
          placeholder={t("support-ops.slas.durationPlaceholder")}
          aria-label={`${label} ${t("support-ops.slas.durationValueLabel")}`}
          onChange={(e) => onChange({ ...value, amount: e.target.value })}
          className="w-28"
        />
        <Select
          items={unitItems}
          value={value.unit}
          onValueChange={(next) => {
            if (next) onChange({ ...value, unit: next as DurationUnit });
          }}
        >
          <SelectTrigger
            size="sm"
            aria-label={`${label} ${t("support-ops.slas.durationUnitLabel")}`}
            className="w-32"
          >
            <SelectValue>
              {(current: DurationUnit | null) =>
                current ? t(DURATION_UNIT_KEYS[current]) : ""
              }
            </SelectValue>
          </SelectTrigger>
          <PortalSelectContent>
            <SelectGroup>
              {unitItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </PortalSelectContent>
        </Select>
      </div>
    </div>
  );
}
