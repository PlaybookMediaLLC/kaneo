import { useTranslation } from "react-i18next";
import { cn } from "../../ui/upstream";
import type { AutomationWorkflow } from "../settings-conversations-workflows/workflow-api-types";
import { WORKFLOW_STATUS_KEYS } from "../settings-conversations-workflows/workflow-labels";

export interface RuleStatusProps {
  status: AutomationWorkflow["status"];
}

export function RuleStatus({ status }: RuleStatusProps) {
  const { t } = useTranslation("quills");
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
      <span
        aria-hidden="true"
        className={cn(
          "size-2 rounded-full bg-muted-foreground/50",
          status === "live" && "bg-success-foreground",
          status === "paused" && "bg-warning-foreground",
        )}
      />
      {t(WORKFLOW_STATUS_KEYS[status])}
    </span>
  );
}
