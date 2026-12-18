import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { AlertTriangle, TrendingUp } from "lucide-react";
import { useTranslation } from "react-i18next";
import { client } from "../../../api/client";
import { teamHref } from "../../../team/team-href";
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "../../../ui/upstream";

/** Surfaces fair-demand scores and vote-burst anomaly flags for staff triage (#304). */
export function HygieneSignalsSection({
  workspaceId,
}: {
  workspaceId: string;
}) {
  const { t } = useTranslation("quills");
  const hygiene = useQuery({
    queryKey: ["quills", workspaceId, "posts", "hygiene"] as const,
    queryFn: async () => {
      const res = await client["quills"][":workspaceId"]["posts"][
        "hygiene"
      ].$get({
        param: { workspaceId },
        query: { limit: "10", staleDays: undefined },
      });
      if (!res.ok) return null;
      return res.json();
    },
  });

  const burstFlagged = hygiene.data?.burstFlagged ?? [];
  const fairRanking = hygiene.data?.fairRanked ?? [];
  if (!burstFlagged.length && !fairRanking.length) return null;

  return (
    <div className="mb-4 grid gap-3 md:grid-cols-2">
      {burstFlagged.length > 0 ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-1.5 text-sm font-medium">
              <AlertTriangle
                className="size-4 text-amber-500"
                aria-hidden="true"
              />
              {t("duplicates.hygiene.burstTitle", {
                defaultValue: "Vote-burst anomalies",
              })}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5 text-xs">
            {burstFlagged.slice(0, 5).map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2"
              >
                <Link
                  to={teamHref(
                    workspaceId,
                    `/posts/${encodeURIComponent(item.id)}`,
                  )}
                  className="truncate font-medium underline-offset-2 hover:underline"
                >
                  {item.title}
                </Link>
                <Badge variant="outline">
                  {t("duplicates.hygiene.burstBadge", {
                    defaultValue: "{{count}} burst votes",
                    count: item.voteBurstCount ?? item.voteCount,
                  })}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
      {fairRanking.length > 0 ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-1.5 text-sm font-medium">
              <TrendingUp
                className="size-4 text-muted-foreground"
                aria-hidden="true"
              />
              {t("duplicates.hygiene.fairRankingTitle", {
                defaultValue: "Fair demand ranking",
              })}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5 text-xs">
            {fairRanking.slice(0, 5).map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2"
              >
                <Link
                  to={teamHref(
                    workspaceId,
                    `/posts/${encodeURIComponent(item.id)}`,
                  )}
                  className="truncate font-medium underline-offset-2 hover:underline"
                >
                  {item.title}
                </Link>
                <span className="shrink-0 text-muted-foreground">
                  {t("duplicates.hygiene.fairScore", {
                    defaultValue: "Score {{score}} · {{companies}} co.",
                    score: item.fairScore,
                    companies: item.distinctCompanies,
                  })}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
