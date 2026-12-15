import { MoreHorizontal } from "lucide-react";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import type { GetSetupStateResponse } from "../../../api/team/get-setup-state";
import { useTeamRuntime } from "../../../team/runtime";
import { teamHref } from "../../../team/team-href";
import { IconButton } from "../../../ui/inbox/icon-button";
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuTrigger,
  ShortcutKeys,
  useCommandPaletteStore,
} from "../../../ui/upstream";
import {
  useCommandMenuUsed,
  useSetupChecklistDismissed,
} from "../setup-checklist-storage";
import { SetupChecklistRow } from "./setup-checklist-row";

export type SetupReadiness = GetSetupStateResponse["readiness"];
export type SetupModules = GetSetupStateResponse["modules"];

export interface SetupChecklistProps {
  workspaceId: string;
  /** Derived support-desk readiness flags from `getQuillsSetupState`. Undefined while loading. */
  readiness?: SetupReadiness;
  /** Enabled workspace modules; hides checklist when all support modules are explicitly off. */
  modules?: SetupModules;
  /** Optional external dismissed state when coordinated with sibling onboarding cards. */
  dismissed?: boolean;
  onDismiss?: () => void;
}

/** True when at least one support module is enabled (or module flags are not yet narrowed). */
export function hasSupportModulesEnabled(modules?: SetupModules): boolean {
  if (!modules) return true;
  return Boolean(
    modules.supportInbox || modules.supportTickets || modules.helpCenter,
  );
}

/** True when readiness is loaded and fewer than all 4 support setup steps are done. */
export function hasPendingSupportSetup(
  readiness?: SetupReadiness,
  modules?: SetupModules,
): boolean {
  if (!readiness || !hasSupportModulesEnabled(modules)) return false;
  return !(
    readiness.inboundEmailConnected &&
    readiness.sendingDomainVerified &&
    readiness.widgetInstalled &&
    readiness.firstArticlePublished
  );
}

function buildConfigSteps(workspaceId: string, readiness: SetupReadiness) {
  return [
    {
      id: "inboundEmail",
      labelKey: "team.setup.steps.inboundEmail",
      done: readiness.inboundEmailConnected,
      to: teamHref(workspaceId, "/settings/conversations/email"),
      search: { from: "setup" },
      hash: "inbound",
    },
    {
      id: "sendingDomain",
      labelKey: "team.setup.steps.sendingDomain",
      done: readiness.sendingDomainVerified,
      to: teamHref(workspaceId, "/settings/conversations/email"),
      search: { from: "setup" },
      hash: "domains",
    },
    {
      id: "widget",
      labelKey: "team.setup.steps.widget",
      done: readiness.widgetInstalled,
      to: teamHref(workspaceId, "/share"),
      search: { from: "setup" },
      hash: "widget-embed",
    },
    {
      id: "firstArticle",
      labelKey: "team.setup.steps.firstArticle",
      done: readiness.firstArticlePublished,
      to: teamHref(workspaceId, "/knowledge"),
      search: { from: "setup" },
    },
  ];
}

/**
 * Compact, quiet Linear-style support-desk setup checklist rendered at the top of team home.
 * Ticks from real workspace readiness, hides itself once all 4 steps are done, supports per-viewer
 * dismissal via an overflow menu, and stays strictly read-only without settings links for viewers.
 */
export function SetupChecklist({
  workspaceId,
  readiness,
  modules,
  dismissed: controlledDismissed,
  onDismiss,
}: SetupChecklistProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const viewerId = team.viewer.kind === "user" ? team.viewer.id : "anon";
  const canManage = team.permissions.manageSettings;
  const [localDismissed, dismissLocally] = useSetupChecklistDismissed(
    workspaceId,
    viewerId,
  );
  const dismissed = controlledDismissed ?? localDismissed;
  const dismiss = onDismiss ?? dismissLocally;
  const [cmdkUsed, markCmdkUsed] = useCommandMenuUsed(workspaceId, viewerId);
  const openedForWorkspace = useCommandPaletteStore((s) =>
    Boolean(s.openedWorkspaces[workspaceId]),
  );
  const openPalette = useCommandPaletteStore((s) => s.openPalette);

  useEffect(() => {
    if (openedForWorkspace && !cmdkUsed) {
      markCmdkUsed();
    }
  }, [openedForWorkspace, cmdkUsed, markCmdkUsed]);

  if (!hasPendingSupportSetup(readiness, modules) || dismissed || !readiness)
    return null;

  const steps = buildConfigSteps(workspaceId, readiness);
  const doneCount = steps.filter((step) => step.done).length;

  return (
    <section
      aria-labelledby="team-setup-checklist"
      className="grid gap-2.5 rounded-lg border border-border bg-background p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 id="team-setup-checklist" className="text-sm font-semibold">
            {t("team.setup.title")}
          </h2>
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            {t("team.setup.progress", { done: doneCount, total: steps.length })}
          </span>
        </div>
        <Menu>
          <MenuTrigger
            render={
              <IconButton label={t("team.setup.actions")} size="icon-xs">
                <MoreHorizontal aria-hidden="true" />
              </IconButton>
            }
          />
          <MenuPopup align="end">
            <MenuItem onClick={dismiss}>{t("team.setup.dismiss")}</MenuItem>
          </MenuPopup>
        </Menu>
      </div>
      <ul className="-mx-2 grid gap-0.5">
        <SetupChecklistRow
          label={t("team.setup.steps.commandMenu")}
          done={cmdkUsed}
          trailing={<ShortcutKeys id="openCommandMenu" tone="muted" />}
          onAction={() => {
            markCmdkUsed();
            openPalette(workspaceId);
          }}
        />
        {steps.map((step) => (
          <SetupChecklistRow
            key={step.id}
            label={t(step.labelKey)}
            done={step.done}
            to={canManage ? step.to : undefined}
            search={canManage ? step.search : undefined}
            hash={canManage ? step.hash : undefined}
          />
        ))}
      </ul>
    </section>
  );
}
