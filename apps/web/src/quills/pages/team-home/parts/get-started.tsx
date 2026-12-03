import { X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { GetSetupStateResponse } from "../../../api/team/get-setup-state";
import { useApplyWorkspacePreset } from "../../../hooks/team/use-apply-workspace-preset";
import { useGetSetupState } from "../../../hooks/team/use-get-setup-state";
import { useUpdateSetupState } from "../../../hooks/team/use-update-setup-state";
import { useTeamRuntime } from "../../../team/runtime";
import { IconButton } from "../../../ui/inbox/icon-button";
import { HeroOrbit } from "../../../ui/illustrations/hero-orbit";
import { StartArt } from "../../../ui/illustrations/start-art";
import { Badge, toast } from "../../../ui/upstream";
import { useGetStartedHidden } from "../get-started-hidden";
import { FounderSteps } from "./founder-steps";

export interface GetStartedProps {
  workspaceId: string;
  /** Feedback boards available for quick delivery-project linking. */
  boards?: readonly { id: string; name: string }[];
  /** Optional parent-loaded setup state (`null` while loading) to avoid child-first fetch ordering. */
  setupState?: GetSetupStateResponse | null;
}

const STEP_IDS = [
  "preset",
  "delivery",
  "portal",
  "orchestrator",
  "releases",
] as const;

/**
 * Server-persisted Founder Launch Checklist (`GET/PATCH /settings/setup-state`,
 * `POST /settings/preset`, `PUT /boards/{boardId}/delivery`). All mutations are gated on
 * `team.permissions.manageSettings` so non-admin teammates never receive 403s.
 */
export function GetStarted({
  workspaceId,
  boards = [],
  setupState,
}: GetStartedProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const canManage = team.permissions.manageSettings;
  const [localHidden, hideLocally] = useGetStartedHidden(workspaceId);

  const ownSetup = useGetSetupState(
    { param: { workspaceId: setupState === undefined ? workspaceId : "" } },
    team.viewer,
  );
  const data =
    setupState === undefined ? ownSetup.data : (setupState ?? undefined);
  const applyPreset = useApplyWorkspacePreset(team.viewer);
  const updateSetup = useUpdateSetupState(team.viewer);

  if (localHidden || data?.dismissed) return null;

  const completed = new Set(data?.completedSteps ?? []);
  const doneCount = STEP_IDS.filter((id) => completed.has(id)).length;
  const notifyError = () => {
    toast.error(t("team.home.start.saveFailed"));
  };

  const toggleStep = (stepId: string) => {
    if (!canManage) return;
    const next = new Set(completed);
    if (next.has(stepId)) next.delete(stepId);
    else next.add(stepId);
    updateSetup.mutate(
      {
        param: { workspaceId },
        json: { completedSteps: [...next] },
      },
      { onError: notifyError },
    );
  };

  const markComplete = (stepId: string) => {
    if (!canManage || completed.has(stepId)) return;
    updateSetup.mutate(
      {
        param: { workspaceId },
        json: { completedSteps: [...completed, stepId] },
      },
      { onError: notifyError },
    );
  };

  const choosePreset = (preset: "solo_founder" | "full") => {
    if (!canManage) return;
    applyPreset.mutate(
      { param: { workspaceId }, json: { preset } },
      { onSuccess: () => markComplete("preset"), onError: notifyError },
    );
  };

  const dismiss = () => {
    hideLocally();
    if (canManage) {
      updateSetup.mutate(
        { param: { workspaceId }, json: { dismissed: true } },
        { onError: notifyError },
      );
    }
  };

  return (
    <section
      aria-labelledby="team-home-start"
      className="group relative isolate grid gap-4 pt-2"
    >
      <HeroOrbit />
      <div className="flex items-start gap-4">
        <StartArt />
        <div className="grid min-w-0 flex-1 gap-1 self-center">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="team-home-start" className="text-base font-semibold">
              {t("team.home.start.title")}
            </h2>
            <Badge variant="outline">
              {t("team.home.start.progress", {
                done: doneCount,
                total: STEP_IDS.length,
              })}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            {t("team.home.start.text")}
          </p>
        </div>
        <IconButton label={t("team.home.start.hide")} onClick={dismiss}>
          <X aria-hidden="true" />
        </IconButton>
      </div>
      <FounderSteps
        workspaceId={workspaceId}
        boards={boards}
        completed={completed}
        activePreset={data?.preset ?? null}
        canManage={canManage}
        applyingPreset={applyPreset.isPending}
        onChoosePreset={choosePreset}
        onToggleStep={toggleStep}
        onMarkComplete={markComplete}
      />
    </section>
  );
}
