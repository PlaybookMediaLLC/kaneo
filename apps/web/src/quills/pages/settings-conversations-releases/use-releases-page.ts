import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { listAssistantEvalRunsQuery } from "../../api/team/list-assistant-eval-runs";
import type { PortalProblem, Viewer } from "../../core/types";
import { useCreateAssistantRelease } from "../../hooks/team/use-create-assistant-release";
import { useDiffAssistantRelease } from "../../hooks/team/use-diff-assistant-release";
import { useGetAssistantRelease } from "../../hooks/team/use-get-assistant-release";
import { useListAssistantReleases } from "../../hooks/team/use-list-assistant-releases";
import { usePromoteAssistantRelease } from "../../hooks/team/use-promote-assistant-release";
import { useRollbackAssistantRelease } from "../../hooks/team/use-rollback-assistant-release";
import { useRunAssistantReleaseEval } from "../../hooks/team/use-run-assistant-release-eval";
import { useTeamRuntime } from "../../team/runtime";
import { toast } from "../../ui/upstream";
import { RELEASE_STATUS_KEY, type KnownEvalRun } from "./release-helpers";
import type {
  CreateReleaseValues,
  RunAssistantReleaseEvalResponse,
} from "./release-types";

function problemKind(error: unknown): PortalProblem["kind"] | undefined {
  return (error as Partial<PortalProblem> | null)?.kind;
}

function asProblem(error: unknown): PortalProblem {
  if (typeof error === "object" && error !== null && "kind" in error) {
    return error as PortalProblem;
  }
  return { kind: "failed" };
}

function useCreateReleaseAction(
  workspaceId: string,
  viewer: Viewer,
  onCreated: (id: string) => void,
) {
  const { t } = useTranslation("quills");
  const [createOpen, setCreateOpen] = useState(false);
  const mutation = useCreateAssistantRelease(viewer);

  const handleCreate = async (
    values: CreateReleaseValues,
  ): Promise<PortalProblem | void> => {
    try {
      const created = await mutation.mutateAsync({
        param: { workspaceId },
        json: values,
      });
      onCreated(created.id);
      setCreateOpen(false);
      toast.success(
        t("qa-releases.releases.createDialog.createdToast", {
          version: created.version,
        }),
      );
    } catch (error) {
      return asProblem(error);
    }
  };

  return {
    createOpen,
    setCreateOpen,
    handleCreate,
  };
}

function useReleaseEvalAction(workspaceId: string, viewer: Viewer) {
  const { t } = useTranslation("quills");
  const [localEvalRuns, setLocalEvalRuns] = useState<
    Record<string, KnownEvalRun>
  >({});
  const [latestEval, setLatestEval] =
    useState<RunAssistantReleaseEvalResponse | null>(null);
  const mutation = useRunAssistantReleaseEval(viewer);

  const handleRunEval = async (releaseId: string) => {
    try {
      const result = await mutation.mutateAsync({
        param: { workspaceId, releaseId },
      });
      setLatestEval(result);
      setLocalEvalRuns((prev) => ({
        ...prev,
        [result.evalRunId]: {
          id: result.evalRunId,
          passed: result.passed,
          promptDigest: result.snapshotDigest,
        },
      }));
      const message = t(
        result.passed
          ? "qa-releases.releases.detail.evalPassedToast"
          : "qa-releases.releases.detail.evalFailedToast",
        {
          passed: result.results.passedCases,
          total: result.results.totalCases,
        },
      );
      if (result.passed) {
        toast.success(message);
      } else {
        toast.error(message);
      }
    } catch {
      toast.error(t("qa-releases.common.actionFailed"));
    }
  };

  return {
    localEvalRuns,
    latestEval,
    runningEval: mutation.isPending,
    handleRunEval,
  };
}

function usePromoteReleaseAction(workspaceId: string, viewer: Viewer) {
  const { t } = useTranslation("quills");
  const mutation = usePromoteAssistantRelease(viewer);

  const handlePromote = async (
    releaseId: string,
    targetStatus: "canary" | "live",
    rolloutPercent: 10 | 50 | 100,
  ) => {
    try {
      const promoted = await mutation.mutateAsync({
        param: { workspaceId, releaseId },
        json: { targetStatus, rolloutPercent },
      });
      toast.success(
        t("qa-releases.releases.detail.promotedToast", {
          version: promoted.version,
          status: t(RELEASE_STATUS_KEY[promoted.status]),
          percent: promoted.rolloutPercent,
        }),
      );
    } catch (error) {
      toast.error(
        problemKind(error) === "conflict"
          ? t("qa-releases.releases.detail.promoteConflict")
          : t("qa-releases.common.actionFailed"),
      );
    }
  };

  return { promoting: mutation.isPending, handlePromote };
}

function useRollbackReleaseAction(
  workspaceId: string,
  viewer: Viewer,
  onRestored: (id: string) => void,
) {
  const { t } = useTranslation("quills");
  const mutation = useRollbackAssistantRelease(viewer);

  const handleRollback = async (releaseId: string) => {
    try {
      const result = await mutation.mutateAsync({
        param: { workspaceId, releaseId },
        json: {},
      });
      onRestored(result.restoredRelease.id);
      toast.success(
        t("qa-releases.releases.detail.rolledBackToast", {
          version: result.restoredRelease.version,
        }),
      );
    } catch (error) {
      toast.error(
        problemKind(error) === "conflict"
          ? t("qa-releases.releases.detail.rollbackConflict")
          : t("qa-releases.common.actionFailed"),
      );
    }
  };

  return { rollingBack: mutation.isPending, handleRollback };
}

function useEvalRunsLookup(
  workspaceId: string,
  viewer: Viewer,
  canManage: boolean,
  localEvalRuns: Record<string, KnownEvalRun>,
) {
  const evalRunsQuery = useQuery({
    ...listAssistantEvalRunsQuery({ param: { workspaceId } }, viewer),
    enabled: Boolean(workspaceId) && canManage,
  });

  return useMemo(() => {
    const map = new Map<string, KnownEvalRun>();
    for (const run of evalRunsQuery.data?.items ?? []) {
      map.set(run.id, {
        id: run.id,
        passed: run.passed,
        promptDigest: run.promptDigest,
      });
    }
    for (const run of Object.values(localEvalRuns)) {
      map.set(run.id, run);
    }
    return map;
  }, [evalRunsQuery.data?.items, localEvalRuns]);
}

export function useReleasesPage(workspaceId: string) {
  const team = useTeamRuntime();
  const canManage = team.permissions.manageSettings;
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const listQuery = useListAssistantReleases(
    { param: { workspaceId } },
    team.viewer,
  );
  const releases = listQuery.data?.items ?? [];
  const selectedRelease =
    releases.find((item) => item.id === selectedId) ?? releases[0] ?? null;
  const target = {
    param: { workspaceId, releaseId: selectedRelease?.id ?? "" },
  };
  const detailQuery = useGetAssistantRelease(target, team.viewer);
  const diffQuery = useDiffAssistantRelease(target, team.viewer);

  const create = useCreateReleaseAction(
    workspaceId,
    team.viewer,
    setSelectedId,
  );
  const evalAction = useReleaseEvalAction(workspaceId, team.viewer);
  const promote = usePromoteReleaseAction(workspaceId, team.viewer);
  const rollback = useRollbackReleaseAction(
    workspaceId,
    team.viewer,
    setSelectedId,
  );
  const evalRunsById = useEvalRunsLookup(
    workspaceId,
    team.viewer,
    canManage,
    evalAction.localEvalRuns,
  );
  const findById = (id: string | null | undefined) =>
    releases.find((r) => r.id === id) ?? null;

  return {
    canManage,
    releases,
    liveRelease: findById(listQuery.data?.liveReleaseId),
    canaryRelease: findById(listQuery.data?.canaryReleaseId),
    selectedRelease,
    setSelectedId,
    listQuery,
    detailQuery,
    diffQuery,
    evalRunsById,
    ...create,
    ...evalAction,
    ...promote,
    ...rollback,
  };
}
