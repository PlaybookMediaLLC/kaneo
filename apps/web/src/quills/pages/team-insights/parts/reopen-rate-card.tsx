import { useQuery } from "@tanstack/react-query";
import { RotateCcw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { client } from "../../../api/client";
import { Card, CardContent, CardHeader, CardTitle } from "../../../ui/upstream";

/** Conversation & ticket reopen rate card (#311). */
export function ReopenRateCard({
  workspaceId,
  days = 30,
}: {
  workspaceId: string;
  days?: number;
}) {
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
      const res = await client["quills"][":workspaceId"]["reporting"][
        "support"
      ]["reopens"].$get({
        param: { workspaceId },
        query: { days: String(days) },
      });
      if (!res.ok) return null;
      return res.json();
    },
  });

  if (!report.data) return null;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-1.5 text-sm font-medium">
          <RotateCcw
            className="size-4 text-muted-foreground"
            aria-hidden="true"
          />
          {t("insights.reopens.title", {
            defaultValue: "Reopen rate ({{days}}d)",
            days: report.data.days,
          })}
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <p className="text-xs text-muted-foreground">Conversations</p>
          <p className="text-lg font-semibold">
            {report.data.conversations.reopenRatePercent}%
          </p>
          <p className="text-xs text-muted-foreground">
            {report.data.conversations.reopenedCount} reopened /{" "}
            {report.data.conversations.resolvedCount} resolved
          </p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Tickets</p>
          <p className="text-lg font-semibold">
            {report.data.tickets.reopenRatePercent}%
          </p>
          <p className="text-xs text-muted-foreground">
            {report.data.tickets.reopenedCount} reopened /{" "}
            {report.data.tickets.resolvedCount} resolved
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
