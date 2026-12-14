import { useTranslation } from "react-i18next";
import { Label, Switch } from "../../../ui/upstream";
import type { ConnectorFormValues } from "../connector.type";

export interface ConnectorAssignmentsBlockProps {
  id: string;
  values: ConnectorFormValues;
  onChange: (next: ConnectorFormValues) => void;
}

export function ConnectorAssignmentsBlock({
  id,
  values,
  onChange,
}: ConnectorAssignmentsBlockProps) {
  const { t } = useTranslation("quills");
  return (
    <div className="space-y-2 rounded-lg border border-border p-3">
      <p className="text-sm font-medium">
        {t("ai-studio.connectors.assignments")}
      </p>
      <div className="flex items-center justify-between gap-4">
        <Label htmlFor={`${id}-agent`} className="flex flex-col">
          <span>{t("ai-studio.common.agent")}</span>
          <span className="text-xs font-normal text-muted-foreground">
            {t("ai-studio.connectors.assignAgentHelp")}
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
          <span>{t("ai-studio.common.copilot")}</span>
          <span className="text-xs font-normal text-muted-foreground">
            {t("ai-studio.connectors.assignCopilotHelp")}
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
