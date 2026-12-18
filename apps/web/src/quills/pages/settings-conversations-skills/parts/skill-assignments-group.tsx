import { useTranslation } from "react-i18next";
import { Label, Switch } from "../../../ui/upstream";
import type { SkillFormValues } from "../skill.type";

export interface SkillAssignmentsGroupProps {
  id: string;
  values: SkillFormValues;
  onChange: (next: SkillFormValues) => void;
}

export function SkillAssignmentsGroup({
  id,
  values,
  onChange,
}: SkillAssignmentsGroupProps) {
  const { t } = useTranslation("quills");
  return (
    <div className="space-y-2 rounded-lg border border-border p-3">
      <p className="text-sm font-medium">{t("ai-studio.skills.assignments")}</p>
      <div className="flex items-center justify-between gap-4">
        <Label htmlFor={`${id}-agent`} className="flex flex-col">
          <span>{t("ai-studio.skills.assignAgent")}</span>
          <span className="text-xs font-normal text-muted-foreground">
            {t("ai-studio.skills.assignAgentHelp")}
          </span>
        </Label>
        <Switch
          id={`${id}-agent`}
          checked={values.assignments.agent}
          onCheckedChange={(agent) =>
            onChange({
              ...values,
              assignments: { ...values.assignments, agent },
            })
          }
        />
      </div>
      <div className="flex items-center justify-between gap-4">
        <Label htmlFor={`${id}-copilot`} className="flex flex-col">
          <span>{t("ai-studio.skills.assignCopilot")}</span>
          <span className="text-xs font-normal text-muted-foreground">
            {t("ai-studio.skills.assignCopilotHelp")}
          </span>
        </Label>
        <Switch
          id={`${id}-copilot`}
          checked={values.assignments.copilot}
          onCheckedChange={(copilot) =>
            onChange({
              ...values,
              assignments: { ...values.assignments, copilot },
            })
          }
        />
      </div>
    </div>
  );
}
