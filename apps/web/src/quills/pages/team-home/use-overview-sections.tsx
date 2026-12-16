import { type ReactNode } from "react";
import { statusProgress } from "../../core/status-progress";
import { type Section } from "./layout";
import { Activity } from "./parts/activity";
import { CustomerQueue } from "./parts/customer-queue";
import { FeedbackList } from "./parts/feedback-list";
import { Health } from "./parts/health";
import { Trending } from "./parts/trending";
import { WorkSummary } from "./parts/work-summary";
import type { Overview } from "./use-overview";
import type { SummaryProps } from "./parts/use-work-items";
import { useOnboarding } from "./parts/use-onboarding";
import { BoardList } from "./parts/board-list";
import { ReadyToAnnounce } from "./parts/ready-to-announce";

function reviewStatus({ data, totals }: Overview) {
  const statuses = totals?.postStatuses ?? [];
  const current = data?.feedback.reviewStatusId;
  return {
    color: statuses.find((status) => status.id === current)?.color,
    progress: statusProgress(
      statuses.map(({ id }) => ({ id, category: "active" })),
      current,
    ),
  };
}

export function useOverviewSections(
  source: Overview,
  summary: SummaryProps,
  open: (id: string) => void,
) {
  const { data, setup, modules, feedback, canAnnounce, overview, boards } =
    source;
  const { now } = summary;
  const onboarding = useOnboarding(source);
  const blocks: Record<Section, ReactNode> = {
    attention: <WorkSummary {...summary} />,
    conversations: data && modules?.supportInbox !== false && (
      <CustomerQueue support={data.support} now={now} />
    ),
    feedback: data && feedback && (
      <FeedbackList
        feedback={data.feedback}
        status={reviewStatus(source)}
        preview={open}
        refresh={() => void overview.refetch()}
        now={now}
      />
    ),
    announce: data && canAnnounce && (
      <ReadyToAnnounce feedback={data.feedback} open={summary.onAnnounce} />
    ),
    setup: onboarding,
    trending: data && feedback && <Trending items={data.momentum} />,
    activity: showActivity(source) && <Activity now={now} />,
    health: setup && <Health data={data} setup={setup} />,
    boards: showBoards(source) && <BoardList boards={boards} />,
  };
  return blocks;
}
function showActivity({ data, ready, boards }: Overview) {
  return data || (ready && !boards.error);
}
function showBoards({ feedback, overview, boards }: Overview) {
  return feedback && !(overview.error && boards.error);
}
