import { useListSettings } from "../../hooks/team/use-list-settings";
import { FeedbackInsights } from "./parts/feedback-insights";
import { CsatInsights } from "./parts/csat-insights";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useGetFeedbackInsights } from "../../hooks/team/use-get-feedback-insights";
import { useTeamRuntime } from "../../team/runtime";
import { TeamStateView } from "../../team/team-state-view";
import { ListHeader } from "../../ui/inbox/list-header";
import { PageFrame } from "../../ui/page-frame";
import {
  Button,
  MenuGroupLabel,
  MenuRadioGroup,
  MenuRadioItem,
} from "../../ui/upstream";

export interface TeamInsightsPageProps {
  workspaceId: string;
  params: Record<string, string>;
  search: Record<string, unknown>;
}

const DAY = 86_400_000;
const ranges = [7, 30, 90, 180];
export function TeamInsightsPage({ workspaceId }: TeamInsightsPageProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();

  const [days, setDays] = useState(30);
  // Whole UTC days up to today, as the API counts them.
  const from = new Date(Date.now() - (days - 1) * DAY)
    .toISOString()
    .slice(0, 10);
  const insights = useGetFeedbackInsights(
    { param: { workspaceId }, query: { from } },
    team.viewer,
  );
  const data = insights.data;
  const settings = useListSettings({ param: { workspaceId } }, team.viewer);
  const allowed =
    team.permissions.read &&
    !team.permissionsLoading &&
    settings.data?.modules.supportInbox;
  const [support, setSupport] = useState(false);
  const to = new Date(Date.parse(from) + days * DAY).toISOString();
  return (
    <PageFrame titleKey="insights.title" variant="app" landmark={false}>
      <ListHeader
        title={t("insights.title")}
        filters={
          <MenuRadioGroup
            value={days}
            onValueChange={(value) => setDays(Number(value))}
          >
            <MenuGroupLabel>{t("insights.range")}</MenuGroupLabel>
            {ranges.map((count) => (
              <MenuRadioItem key={count} value={count}>
                {t("insights.lastDays", { count })}
              </MenuRadioItem>
            ))}
          </MenuRadioGroup>
        }
      />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-1 pb-6">
        {allowed && (
          <div
            role="group"
            aria-label={t("insights.csat.switch")}
            className="mb-4 flex gap-1"
          >
            <Button
              size="sm"
              aria-pressed={!support}
              variant={!support ? "secondary" : "ghost"}
              onClick={() => setSupport(false)}
            >
              {t("insights.csat.feedback")}
            </Button>
            <Button
              size="sm"
              aria-pressed={support}
              variant={support ? "secondary" : "ghost"}
              onClick={() => setSupport(true)}
            >
              {t("insights.csat.support")}
            </Button>
          </div>
        )}
        {allowed && support ? (
          <CsatInsights
            key={workspaceId + from}
            workspaceId={workspaceId}
            from={from + "T00:00:00.000Z"}
            to={to}
          />
        ) : (
          <TeamStateView
            loading={insights.isLoading}
            problem={insights.error ?? null}
            onRetry={() => void insights.refetch()}
          >
            {data && <FeedbackInsights workspaceId={workspaceId} data={data} />}
          </TeamStateView>
        )}
      </div>
    </PageFrame>
  );
}
