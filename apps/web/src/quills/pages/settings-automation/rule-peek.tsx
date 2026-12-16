import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { PortalSheetContent } from "../../ui/portal-sheet-content";
import { Sheet, SheetHeader, SheetTitle, SheetPanel } from "../../ui/upstream";
import { graphToBlocks } from "../settings-automation-rule/graph-builder";
import { triggerLabel } from "../settings-automation-rule/rule-labels";
import type { RuleOptions } from "../settings-automation-rule/rule-options";
import { RuleStatus } from "../settings-automation-rule/rule-status";
import { RuleSteps } from "../settings-automation-rule/rule-steps";
import type { AutomationWorkflow } from "../settings-conversations-workflows/workflow-api-types";

export interface RulePeekProps {
  rule: AutomationWorkflow;
  options: RuleOptions;
  href: string;
  onClose: () => void;
}

export function RulePeek({ rule, options, href, onClose }: RulePeekProps) {
  const { t } = useTranslation("quills");
  const graph = graphToBlocks(rule.graph);
  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <PortalSheetContent>
        <SheetHeader>
          <SheetTitle className="wrap-anywhere">{rule.name}</SheetTitle>
        </SheetHeader>
        <SheetPanel className="space-y-5">
          <div className="flex items-center justify-between gap-3 text-sm">
            <RuleStatus status={rule.status} />
            <Link className="underline underline-offset-4" to={href}>
              {t("automation.open")}
            </Link>
          </div>
          <p className="text-sm font-medium">
            {triggerLabel(rule.triggerType, t)}
          </p>
          {graph ? (
            <RuleSteps
              blocks={graph.blocks}
              options={options}
              links={rule.triggerType.startsWith("link.")}
              errors={new Map()}
              atLimit={false}
            />
          ) : (
            <p className="text-sm">{t("automation.unsupported")}</p>
          )}
        </SheetPanel>
      </PortalSheetContent>
    </Sheet>
  );
}
