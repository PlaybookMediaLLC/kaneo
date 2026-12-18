import { useQuery } from "@tanstack/react-query";
import { RotateCcw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { client } from "../../../api/client";
import { Card, CardContent, CardHeader, CardTitle } from "../../../ui/upstream";

export interface ReopenRateCardProps {
  workspaceId: string;
  days?: number;
}

/** Conversation & ticket reopen rate card (#311). */
export function ReopenRateCard({
  workspaceId,
  days = 30,
}: ReopenRateCardProps) {
  const { t } = useTranslation("quills");
  const report = useQuery({
    queryKey: [
      "quills",
      workspaceId,
      "reporting",
      "support",
      "reopens",
      days,
    ] as const,
    queryFn: async () => {
      try {
        const res = await client["quills"][":workspaceId"]["reporting"][
          "support"
        ]["reopens"].$get({
          param: { workspaceId },
          query: { days: String(days) },
        });
        if (!res.ok) return null;
        return res.json();
      } catch {
        return null;
      }
    },
  });

  if (!report.data?.conversations || !report.data?.tickets) return null;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-1.5 text-sm font-medium">
          <RotateCcw
            className="size-4 text-muted-foreground"
            aria-hidden="true"
          />
          {t("insights.reopens.title", { days: report.data.days })}
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <p className="text-xs text-muted-foreground">
            {t("insights.reopens.conversations")}
          </p>
          <p className="text-lg font-semibold">
            {t("insights.reopens.percent", {
              rate: report.data.conversations.reopenRatePercent,
            })}
          </p>
          <p className="text-xs text-muted-foreground">
            {t("insights.reopens.summary", {
              reopened: report.data.conversations.reopenedCount,
              resolved: report.data.conversations.resolvedCount,
            })}
          </p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">
            {t("insights.reopens.tickets")}
          </p>
          <p className="text-lg font-semibold">
            {t("insights.reopens.percent", {
              rate: report.data.tickets.reopenRatePercent,
            })}
          </p>
          <p className="text-xs text-muted-foreground">
            {t("insights.reopens.summary", {
              reopened: report.data.tickets.reopenedCount,
              resolved: report.data.tickets.resolvedCount,
            })}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
