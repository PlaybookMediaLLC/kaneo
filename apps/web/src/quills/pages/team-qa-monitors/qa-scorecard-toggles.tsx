import { useTranslation } from "react-i18next";
import { Label, Switch } from "../../ui/upstream";

export interface QaScorecardTogglesProps {
  id: string;
  autoGrade: boolean;
  enabled: boolean;
  onAutoGradeChange: (next: boolean) => void;
  onEnabledChange: (next: boolean) => void;
}

export function QaScorecardToggles({
  id,
  autoGrade,
  enabled,
  onAutoGradeChange,
  onEnabledChange,
}: QaScorecardTogglesProps) {
  const { t } = useTranslation("quills");

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2">
        <div className="space-y-0.5">
          <Label htmlFor={`${id}-auto-grade`} className="text-xs font-medium">
            {t("qa-releases.qa.scorecardDialog.autoGradeLabel")}
          </Label>
          <p className="text-xs text-muted-foreground">
            {t("qa-releases.qa.scorecardDialog.autoGradeHelp")}
          </p>
        </div>
        <Switch
          id={`${id}-auto-grade`}
          checked={autoGrade}
          onCheckedChange={(next) => onAutoGradeChange(next)}
        />
      </div>
      <div className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2">
        <div className="space-y-0.5">
          <Label htmlFor={`${id}-enabled`} className="text-xs font-medium">
            {t("qa-releases.qa.scorecardDialog.enabledLabel")}
          </Label>
          <p className="text-xs text-muted-foreground">
            {t("qa-releases.qa.scorecardDialog.enabledHelp")}
          </p>
        </div>
        <Switch
          id={`${id}-enabled`}
          checked={enabled}
          onCheckedChange={(next) => onEnabledChange(next)}
        />
      </div>
    </div>
  );
}
