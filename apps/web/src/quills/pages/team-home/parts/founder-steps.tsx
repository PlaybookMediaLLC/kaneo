import {
  AppWindow,
  Bot,
  GitBranch,
  Rocket,
  SlidersHorizontal,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { portalHref } from "../../../core/portal-href";
import { teamHref } from "../../../team/team-href";
import { ChecklistStep } from "./checklist-step";
import { DeliveryStepAction } from "./delivery-step-action";
import { PresetActions } from "./preset-actions";

export interface FounderStepsProps {
  workspaceId: string;
  boards: readonly { id: string; name: string }[];
  completed: ReadonlySet<string>;
  activePreset: "solo_founder" | "full" | null;
  canManage: boolean;
  applyingPreset: boolean;
  onChoosePreset: (preset: "solo_founder" | "full") => void;
  onToggleStep: (stepId: string) => void;
  onMarkComplete: (stepId: string) => void;
}

/** The five founder launch steps rendered inside `GetStarted`. */
export function FounderSteps({
  workspaceId,
  boards,
  completed,
  activePreset,
  canManage,
  applyingPreset,
  onChoosePreset,
  onToggleStep,
  onMarkComplete,
}: FounderStepsProps) {
  const { t } = useTranslation("quills");

  return (
    <ul className="grid gap-3">
      <ChecklistStep
        icon={SlidersHorizontal}
        title={t("team.home.start.preset")}
        text={t("team.home.start.presetText")}
        done={completed.has("preset")}
        canManage={canManage}
        onToggle={() => onToggleStep("preset")}
      >
        {canManage ? (
          <PresetActions
            activePreset={activePreset}
            loading={applyingPreset}
            onChoose={onChoosePreset}
          />
        ) : null}
      </ChecklistStep>
      <ChecklistStep
        icon={GitBranch}
        title={t("team.home.start.delivery")}
        text={t("team.home.start.deliveryText")}
        done={completed.has("delivery")}
        canManage={canManage}
        onToggle={() => onToggleStep("delivery")}
        links={[
          {
            label: t("team.home.start.githubLink"),
            to: teamHref(workspaceId, "/settings/integrations"),
          },
        ]}
      >
        {canManage ? (
          <DeliveryStepAction
            workspaceId={workspaceId}
            boards={boards}
            onLinked={() => onMarkComplete("delivery")}
          />
        ) : null}
      </ChecklistStep>
      <ChecklistStep
        icon={AppWindow}
        title={t("team.home.start.portal")}
        text={t("team.home.start.portalText")}
        done={completed.has("portal")}
        canManage={canManage}
        onToggle={() => onToggleStep("portal")}
        links={[
          {
            label: t("team.home.start.portalBrand"),
            to: teamHref(workspaceId, "/settings/branding"),
          },
          {
            label: t("team.home.start.portalWidget"),
            to: teamHref(workspaceId, "/settings/conversations/widget"),
          },
          {
            label: t("team.home.start.portalOpen"),
            to: portalHref(workspaceId, ""),
            external: true,
          },
        ]}
      />
      <ChecklistStep
        icon={Bot}
        title={t("team.home.start.orchestrator")}
        text={t("team.home.start.orchestratorText")}
        done={completed.has("orchestrator")}
        canManage={canManage}
        onToggle={() => onToggleStep("orchestrator")}
        links={[
          {
            label: t("team.home.start.orchestratorLink"),
            to: teamHref(workspaceId, "/settings/integrations"),
          },
        ]}
      />
      <ChecklistStep
        icon={Rocket}
        title={t("team.home.start.releases")}
        text={t("team.home.start.releasesText")}
        done={completed.has("releases")}
        canManage={canManage}
        onToggle={() => onToggleStep("releases")}
        links={[
          {
            label: t("team.home.start.releasesLink"),
            to: teamHref(workspaceId, "/releases"),
          },
        ]}
      />
    </ul>
  );
}
