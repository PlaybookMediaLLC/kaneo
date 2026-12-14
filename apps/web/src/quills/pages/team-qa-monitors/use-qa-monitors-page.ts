import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { PortalProblem, Viewer } from "../../core/types";
import { useAddQaEvaluationToEvalSuite } from "../../hooks/team/use-add-qa-evaluation-to-eval-suite";
import { useCreateQaEvaluation } from "../../hooks/team/use-create-qa-evaluation";
import { useCreateQaScorecard } from "../../hooks/team/use-create-qa-scorecard";
import { useDeleteQaScorecard } from "../../hooks/team/use-delete-qa-scorecard";
import { useGetQaMetrics } from "../../hooks/team/use-get-qa-metrics";
import { useListQaEvaluations } from "../../hooks/team/use-list-qa-evaluations";
import { useListQaScorecards } from "../../hooks/team/use-list-qa-scorecards";
import { useReviewQaEvaluation } from "../../hooks/team/use-review-qa-evaluation";
import { useUpdateQaScorecard } from "../../hooks/team/use-update-qa-scorecard";
import { useTeamRuntime } from "../../team/runtime";
import { toast } from "../../ui/upstream";
import type { QaReviewStatusFilter } from "./qa-constants";
import type {
  GradeConversationValues,
  QaScorecardItem,
  ScorecardFormValues,
} from "./qa-types";

function problemKind(error: unknown): PortalProblem["kind"] | undefined {
  return (error as Partial<PortalProblem> | null)?.kind;
}

function rootProblem(message: string): PortalProblem {
  return { kind: "invalid", issues: [{ path: "", message }] };
}

function useQaReviewActions(workspaceId: string, viewer: Viewer) {
  const { t } = useTranslation("quills");
  const [busyEvaluationId, setBusyEvaluationId] = useState<string | null>(null);
  const reviewEvaluation = useReviewQaEvaluation(viewer);
  const addToEval = useAddQaEvaluationToEvalSuite(viewer);

  const handleReview = async (
    evaluationId: string,
    nextStatus: "reviewed" | "dismissed",
  ) => {
    setBusyEvaluationId(evaluationId);
    try {
      await reviewEvaluation.mutateAsync({
        param: { workspaceId, evaluationId },
        json: { reviewStatus: nextStatus },
      });
      toast.success(
        nextStatus === "reviewed"
          ? t("qa-releases.qa.evaluations.reviewedToast")
          : t("qa-releases.qa.evaluations.dismissedToast"),
      );
    } catch {
      toast.error(t("qa-releases.common.actionFailed"));
    } finally {
      setBusyEvaluationId(null);
    }
  };

  const handleAddToEval = async (evaluationId: string) => {
    setBusyEvaluationId(evaluationId);
    try {
      const result = await addToEval.mutateAsync({
        param: { workspaceId, evaluationId },
        json: {},
      });
      toast.success(
        t("qa-releases.qa.evaluations.addedToEvalToast", {
          caseKey: result.caseKey,
        }),
      );
    } catch {
      toast.error(t("qa-releases.common.actionFailed"));
    } finally {
      setBusyEvaluationId(null);
    }
  };

  return { busyEvaluationId, handleReview, handleAddToEval };
}

function useQaGradeAction(workspaceId: string, viewer: Viewer) {
  const { t } = useTranslation("quills");
  const [gradeOpen, setGradeOpen] = useState(false);
  const createEvaluation = useCreateQaEvaluation(viewer);

  const handleGradeSubmit = async (
    values: GradeConversationValues,
  ): Promise<PortalProblem | void> => {
    try {
      await createEvaluation.mutateAsync({
        param: { workspaceId },
        json: {
          scorecardId: values.scorecardId,
          conversationId: values.conversationId,
          evaluatorType: "human",
          scores: values.scores,
          ...(values.summary ? { summary: values.summary } : {}),
        },
      });
      setGradeOpen(false);
      toast.success(t("qa-releases.qa.evaluations.gradedToast"));
    } catch (error) {
      return rootProblem(
        problemKind(error) === "notFound"
          ? t("qa-releases.qa.gradeDialog.notFoundError")
          : t("qa-releases.common.saveFailed"),
      );
    }
  };

  return { gradeOpen, setGradeOpen, handleGradeSubmit };
}

function useQaScorecardSaveAction(workspaceId: string, viewer: Viewer) {
  const { t } = useTranslation("quills");
  const [editingScorecard, setEditingScorecard] =
    useState<QaScorecardItem | null>(null);
  const [scorecardDialogOpen, setScorecardDialogOpen] = useState(false);
  const createScorecard = useCreateQaScorecard(viewer);
  const updateScorecard = useUpdateQaScorecard(viewer);

  const handleSaveScorecard = async (
    values: ScorecardFormValues,
  ): Promise<PortalProblem | void> => {
    try {
      if (editingScorecard) {
        await updateScorecard.mutateAsync({
          param: { workspaceId, scorecardId: editingScorecard.id },
          json: values,
        });
        toast.success(t("qa-releases.qa.scorecards.updatedToast"));
      } else {
        await createScorecard.mutateAsync({
          param: { workspaceId },
          json: values,
        });
        toast.success(t("qa-releases.qa.scorecards.createdToast"));
      }
      setScorecardDialogOpen(false);
    } catch (error) {
      return rootProblem(
        problemKind(error) === "conflict"
          ? t("qa-releases.qa.scorecards.conflictError")
          : t("qa-releases.common.saveFailed"),
      );
    }
  };

  return {
    editingScorecard,
    setEditingScorecard,
    scorecardDialogOpen,
    setScorecardDialogOpen,
    handleSaveScorecard,
  };
}

function useQaScorecardRowActions(workspaceId: string, viewer: Viewer) {
  const { t } = useTranslation("quills");
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const updateScorecard = useUpdateQaScorecard(viewer);
  const deleteScorecard = useDeleteQaScorecard(viewer);

  const handleToggleScorecard = async (
    scorecard: QaScorecardItem,
    enabled: boolean,
  ) => {
    setTogglingId(scorecard.id);
    try {
      await updateScorecard.mutateAsync({
        param: { workspaceId, scorecardId: scorecard.id },
        json: { enabled },
      });
      toast.success(t("qa-releases.qa.scorecards.updatedToast"));
    } catch {
      toast.error(t("qa-releases.common.saveFailed"));
    } finally {
      setTogglingId(null);
    }
  };

  const handleDeleteScorecard = async (scorecardId: string) => {
    setDeletingId(scorecardId);
    try {
      await deleteScorecard.mutateAsync({
        param: { workspaceId, scorecardId },
      });
      toast.success(t("qa-releases.qa.scorecards.deletedToast"));
    } catch {
      toast.error(t("qa-releases.common.actionFailed"));
    } finally {
      setDeletingId(null);
    }
  };

  return {
    togglingId,
    deletingId,
    handleToggleScorecard,
    handleDeleteScorecard,
  };
}

export function useQaMonitorsPage(workspaceId: string) {
  const team = useTeamRuntime();
  const [tab, setTab] = useState("review-queue");
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [reviewStatus, setReviewStatus] = useState<QaReviewStatusFilter>("all");
  const [channel, setChannel] = useState("all");

  const metricsQuery = useGetQaMetrics(
    { param: { workspaceId }, query: channel !== "all" ? { channel } : {} },
    team.viewer,
  );
  const evaluationsQuery = useListQaEvaluations(
    {
      param: { workspaceId },
      query: {
        ...(flaggedOnly ? { flagged: "true" as const } : {}),
        ...(reviewStatus !== "all" ? { reviewStatus } : {}),
        ...(channel !== "all" ? { channel } : {}),
      },
    },
    team.viewer,
  );
  const scorecardsQuery = useListQaScorecards(
    { param: { workspaceId } },
    team.viewer,
  );

  const scorecardItems = scorecardsQuery.data?.items;
  const scorecardNameById = useMemo(
    () => new Map((scorecardItems ?? []).map((s) => [s.id, s.name])),
    [scorecardItems],
  );

  const reviewActions = useQaReviewActions(workspaceId, team.viewer);
  const gradeAction = useQaGradeAction(workspaceId, team.viewer);
  const saveScorecard = useQaScorecardSaveAction(workspaceId, team.viewer);
  const rowActions = useQaScorecardRowActions(workspaceId, team.viewer);

  return {
    permissions: team.permissions,
    tab,
    setTab,
    flaggedOnly,
    setFlaggedOnly,
    reviewStatus,
    setReviewStatus,
    channel,
    setChannel,
    metricsQuery,
    evaluationsQuery,
    scorecardsQuery,
    scorecards: scorecardItems ?? [],
    evaluations: evaluationsQuery.data?.items ?? [],
    scorecardNameById,
    ...reviewActions,
    ...gradeAction,
    ...saveScorecard,
    ...rowActions,
  };
}
