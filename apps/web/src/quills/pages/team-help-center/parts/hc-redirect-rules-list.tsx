import { Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ListHelpCenterRedirectRulesResponse } from "../../../api/team/list-help-center-redirect-rules";
import { Badge, Button } from "../../../ui/upstream";

export interface HcRedirectRulesListProps {
  rules: ListHelpCenterRedirectRulesResponse["rules"];
  onDelete: (ruleId: string) => Promise<void>;
}

export function HcRedirectRulesList({
  rules,
  onDelete,
}: HcRedirectRulesListProps) {
  const { t } = useTranslation("quills");
  return (
    <ul className="divide-y divide-border rounded-lg border border-border">
      {rules.length === 0 ? (
        <li className="p-3 text-xs text-muted-foreground">
          {t("content-admin.hc.redirects.empty")}
        </li>
      ) : (
        rules.map((rule) => (
          <li
            key={rule.id}
            className="flex items-center justify-between gap-2 px-3 py-2 text-sm"
          >
            <div className="flex min-w-0 items-center gap-2">
              <code className="truncate text-xs text-foreground">
                {rule.path}
              </code>
              <Badge variant="secondary" size="sm">
                {rule.targetType}
              </Badge>
              <span className="truncate text-xs text-muted-foreground">
                {rule.targetLabel ?? rule.targetId}
              </span>
            </div>
            <Button
              type="button"
              size="icon-xs"
              variant="ghost"
              aria-label={t("content-admin.common.delete")}
              onClick={() => void onDelete(rule.id)}
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
            </Button>
          </li>
        ))
      )}
    </ul>
  );
}
