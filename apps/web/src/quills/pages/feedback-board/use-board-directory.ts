import { useState } from "react";
import { feedbackStages } from "../../core/feedback-stages";

import { useGetPortalProduct } from "../../hooks/portal/use-get-portal-product";
import { useGetPortalUserStats } from "../../hooks/feedback/use-get-portal-user-stats";
import { useListPortalBoards } from "../../hooks/feedback/use-list-portal-boards";
import { useListPortalStatuses } from "../../hooks/feedback/use-list-portal-statuses";
import type { Viewer } from "../../core/types";
export function useBoardDirectory({
  workspace,
  viewer,
  boardId,
  initialStage,
  remember,
  product,
}: {
  workspace: string;
  viewer: Viewer;
  boardId: string;
  initialStage?: unknown;
  remember: (patch: { stage: string }) => void;
  product?: string;
}) {
  const profile = useGetPortalProduct(
    { param: { workspace, product: product ?? "" } },
    viewer,
  );
  const boards = useListPortalBoards(
    { param: { workspace }, query: { counts: "true" } },
    viewer,
  );
  const statuses = useListPortalStatuses({ param: { workspace } }, viewer);
  const stats = useGetPortalUserStats(
    { param: { workspace: viewer.kind === "user" ? workspace : "" } },
    viewer,
  );
  const visible = boards.data?.items.filter(
    (item) =>
      !product ||
      item.id === profile.data?.publicBoardId ||
      item.id === profile.data?.memberBoardId,
  );
  const [stage, setStage] = useState(
    typeof initialStage === "string" ? initialStage : "",
  );

  // The board rail on wide screens and the filter row on small ones take the same props.
  const rail = visible && {
    product,
    boards: visible,
    workspaceId: workspace,
    boardId,
    stages: feedbackStages(statuses.data?.items ?? []),
    stage,
    onStageChange: (value: string) => {
      setStage(value);
      remember({ stage: value });
    },
  };
  return { profile, boards, visible, statuses, stats, stage, rail };
}
