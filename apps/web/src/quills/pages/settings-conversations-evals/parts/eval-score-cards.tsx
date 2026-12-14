import { useTranslation } from "react-i18next";
import type { EvalRunItem } from "../../../api/team/eval-runs";
import { Card, CardContent, CardHeader, CardTitle } from "../../../ui/upstream";

export interface EvalScoreCardsProps {
  run: EvalRunItem;
}

function formatScore(score: number) {
  return `${Math.round(score * 100)}%`;
}

export function EvalScoreCards({ run }: EvalScoreCardsProps) {
  const { t } = useTranslation("quills");
  const cards = [
    {
      key: "grounding",
      label: t("ai-studio.evals.groundingScore"),
      score: run.groundingScore,
    },
    {
      key: "escalation",
      label: t("ai-studio.evals.escalationScore"),
      score: run.escalationScore,
    },
    {
      key: "decline",
      label: t("ai-studio.evals.declineScore"),
      score: run.declineScore,
    },
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {cards.map((card) => (
        <Card key={card.key}>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              {card.label}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold tabular-nums">
              {formatScore(card.score)}
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
