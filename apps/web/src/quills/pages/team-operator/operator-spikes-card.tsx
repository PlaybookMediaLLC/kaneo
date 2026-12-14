import { AlertTriangle } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  StatusBadge,
  type StatusTone,
} from "../../ui/upstream";
import type { OperatorSpikeItem } from "./operator-api-types";
import {
  OPERATOR_SPIKE_METRIC_KEY,
  OPERATOR_SPIKE_SEVERITY_KEY,
} from "./operator-types";

const SEVERITY_TONE: Record<OperatorSpikeItem["severity"], StatusTone> = {
  critical: "destructive",
  warning: "warning",
  info: "neutral",
};

export interface OperatorSpikesCardProps {
  spikes: readonly OperatorSpikeItem[];
}

export function OperatorSpikesCard({ spikes }: OperatorSpikesCardProps) {
  const { t } = useTranslation("quills");
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
        <CardTitle className="flex items-center gap-1.5 text-sm font-medium">
          <AlertTriangle className="size-4 text-warning" aria-hidden="true" />
          {t("operator.spikes.title")}
        </CardTitle>
        <Badge variant="outline" className="text-xs">
          {spikes.length}
        </Badge>
      </CardHeader>
      <CardContent className="pt-0">
        {spikes.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            {t("operator.spikes.empty")}
          </p>
        ) : (
          <ul className="space-y-2">
            {spikes.map((spike) => (
              <li
                key={`${spike.metric}:${spike.bucketLabel}`}
                className="flex flex-wrap items-start justify-between gap-2 rounded-md border border-border bg-muted/20 px-3 py-2 text-xs"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <StatusBadge tone={SEVERITY_TONE[spike.severity]}>
                      {t(OPERATOR_SPIKE_SEVERITY_KEY[spike.severity])}
                    </StatusBadge>
                    <span className="font-medium text-foreground">
                      {t(OPERATOR_SPIKE_METRIC_KEY[spike.metric])}
                    </span>
                    <span className="text-muted-foreground">
                      {spike.bucketLabel}
                    </span>
                  </div>
                  <p className="text-muted-foreground">{spike.summary}</p>
                </div>
                <span className="shrink-0 font-mono text-xs text-muted-foreground">
                  {t("operator.spikes.baseline", {
                    mean: spike.baselineMean.toFixed(1),
                    current: spike.currentValue.toFixed(1),
                  })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
