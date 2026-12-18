import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { calendarDate } from "../../../core/calendar-date";
import { teamHref } from "../../../team/team-href";
import { RequestRow } from "../../../ui/inbox/request-row";
import { EmptyState } from "../../../ui/empty-state";
import { InsightsArt } from "../../../ui/illustrations/insights-art";
import { MeterList } from "./meter-list";
import { WeeklyTrend } from "./weekly-trend";
import type { GetFeedbackInsightsResponse } from "../../../api/team/get-feedback-insights";
export type FeedbackInsightsProps = {
  workspaceId: string;
  data: GetFeedbackInsightsResponse;
};
const moods = {
  positive: "insights.positive",
  neutral: "insights.neutral",
  negative: "insights.negative",
} as const;
const muted = "text-sm text-muted-foreground";

export function FeedbackInsights({ workspaceId, data }: FeedbackInsightsProps) {
  const { t, i18n } = useTranslation("quills");
  const navigate = useNavigate();
  const post = (id: string) =>
    teamHref(workspaceId, `/posts/${encodeURIComponent(id)}`);

  return (
    <>
      {" "}
      {/* Every tag, mood and top post comes from a post or vote that the weeks count. */}
      {!data.weeks.some((week) => week.posts || week.votes) ? (
        <EmptyState
          art={<InsightsArt />}
          title={t("empty.insights.title")}
          description={t("empty.insights.body")}
        />
      ) : (
        <div className="max-w-4xl space-y-8">
          <p className={muted}>
            {t("insights.period", {
              from: calendarDate(data.from, i18n.language, true),
              to: calendarDate(data.to, i18n.language, true),
            })}
          </p>
          <MeterList
            titleKey="insights.topics"
            emptyKey="insights.noTopics"
            max={Math.max(0, ...data.tags.map((tag) => tag.count))}
            items={data.tags.map((tag) => ({
              id: tag.id,
              label: tag.name,
              value: tag.count,
            }))}
          />
          <MeterList
            titleKey="insights.sentiment"
            emptyKey="insights.noSentiment"
            max={Object.values(data.sentiment).reduce((a, b) => a + b, 0)}
            items={(Object.keys(moods) as (keyof typeof moods)[]).map(
              (mood) => ({
                id: mood,
                label: t(moods[mood]),
                value: data.sentiment[mood],
              }),
            )}
          />
          <WeeklyTrend weeks={data.weeks} />
          <section aria-labelledby="team-insights-top">
            <h2 id="team-insights-top" className="text-base font-semibold">
              {t("insights.topPosts")}
            </h2>
            {data.topPosts.length ? (
              <ol className="-mx-3 mt-2 grid grid-cols-1 gap-0.5">
                {data.topPosts.map((item) => (
                  <li key={item.id}>
                    <RequestRow
                      href={post(item.id)}
                      onOpen={() => void navigate({ to: post(item.id) })}
                      title={item.title}
                      detail={t("insights.newVotes", {
                        board: item.boardName,
                        count: item.newVotes,
                      })}
                    />
                  </li>
                ))}
              </ol>
            ) : (
              <p className={`mt-2 ${muted}`}>{t("insights.noTopPosts")}</p>
            )}
          </section>
        </div>
      )}
    </>
  );
}
