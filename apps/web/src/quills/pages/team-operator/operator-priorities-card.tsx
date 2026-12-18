import { Sparkles, TrendingUp } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  StatusBadge,
  type StatusTone,
} from "../../ui/upstream";
import type { OperatorPriorityItem } from "./operator-api-types";
import {
  buildPrioritySeed,
  OPERATOR_PRIORITY_CATEGORY_KEY,
  OPERATOR_SPIKE_SEVERITY_KEY,
  type ProposalDraftSeed,
} from "./operator-types";

const SEVERITY_TONE: Record<OperatorPriorityItem["severity"], StatusTone> = {
  critical: "destructive",
  warning: "warning",
  info: "neutral",
};

export interface OperatorPrioritiesCardProps {
  priorities: readonly OperatorPriorityItem[];
  onDraftFromPriority: (seed: ProposalDraftSeed) => void;
}

export function OperatorPrioritiesCard({
  priorities,
  onDraftFromPriority,
}: OperatorPrioritiesCardProps) {
  const { t } = useTranslation("quills");
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
        <CardTitle className="flex items-center gap-1.5 text-sm font-medium">
          <TrendingUp className="size-4 text-primary" aria-hidden="true" />
          {t("operator.priorities.title")}
        </CardTitle>
        <Badge variant="outline" className="text-xs">
          {priorities.length}
        </Badge>
      </CardHeader>
      <CardContent className="pt-0">
        {priorities.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            {t("operator.priorities.empty")}
          </p>
        ) : (
          <ul className="space-y-2">
            {priorities.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-start justify-between gap-2 rounded-md border border-border bg-muted/20 px-3 py-2 text-xs"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge tone={SEVERITY_TONE[item.severity]}>
                      {t(OPERATOR_SPIKE_SEVERITY_KEY[item.severity])}
                    </StatusBadge>
                    <Badge variant="outline" className="text-xs">
                      {t(OPERATOR_PRIORITY_CATEGORY_KEY[item.category])}
                    </Badge>
                    {item.evidenceCount > 0 ? (
                      <Badge variant="secondary" className="text-xs">
                        {t("operator.priorities.evidenceCount", {
                          count: item.evidenceCount,
                        })}
                      </Badge>
                    ) : null}
                    <span className="font-medium text-foreground">
                      {item.title}
                    </span>
                  </div>
                  <p className="text-muted-foreground">{item.summary}</p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onDraftFromPriority(buildPrioritySeed(item))}
                >
                  <Sparkles className="size-3.5" aria-hidden="true" />
                  {t("operator.priorities.draftProposal")}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
