import { Link } from "@tanstack/react-router";
import { useViewPreference } from "../../../team/use-view-preference";
import { useTranslation } from "react-i18next";
import type { GetSetupStateResponse } from "../../../api/team/get-setup-state";
import { useTeamRuntime } from "../../../team/runtime";
import { teamHref } from "../../../team/team-href";
import { Button } from "../../../ui/upstream";
import { useSetupChecklistDismissed } from "../setup-checklist-storage";
import { SetupChecklistRow } from "./setup-checklist-row";
import { SetupProgress } from "./setup-progress";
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
  active?: boolean;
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
  return buildConfigSteps("", readiness, modules).some((step) => !step.done);
}

function buildConfigSteps(
  workspaceId: string,
  readiness: SetupReadiness,
  modules?: SetupModules,
) {
  if (!hasSupportModulesEnabled(modules)) return [];
  return [
    {
      id: "inboundEmail",
      benefit: "team.desk.inboundEmail",
      labelKey: "team.setup.steps.inboundEmail",
      done: readiness.inboundEmailConnected,
      to: teamHref(workspaceId, "/settings/conversations/email"),
      search: { from: "setup" },
      hash: "inbound",
    },
    {
      id: "sendingDomain",
      benefit: "team.desk.sendingDomain",
      labelKey: "team.setup.steps.sendingDomain",
      done: readiness.sendingDomainVerified,
      to: teamHref(workspaceId, "/settings/conversations/email"),
      search: { from: "setup" },
      hash: "domains",
    },
    {
      id: "widget",
      benefit: "team.desk.widget",
      labelKey: "team.setup.steps.widget",
      done: readiness.widgetInstalled,
      to: teamHref(workspaceId, "/share"),
      search: { from: "setup" },
      hash: "widget-embed",
    },
    {
      id: "firstArticle",
      benefit: "team.desk.firstArticle",
      labelKey: "team.setup.steps.firstArticle",
      done: readiness.firstArticlePublished,
      to: teamHref(workspaceId, "/knowledge"),
      search: { from: "setup" },
    },
  ].filter((step) => {
    if (!modules) return true;
    if (step.id === "firstArticle") return modules.helpCenter;
    if (step.id === "widget") return modules.supportInbox;
    return modules.supportInbox || modules.supportTickets;
  });
}

export function SetupChecklist({
  workspaceId,
  readiness,
  modules,
  dismissed: controlledDismissed,
  onDismiss,
  active = false,
}: SetupChecklistProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const viewerId = team.viewer.id;
  const canManage = team.permissions.manageSettings;
  const [localDismissed, dismissLocally] = useSetupChecklistDismissed(
    workspaceId,
    viewerId,
  );
  const dismissed = controlledDismissed ?? localDismissed;
  const dismiss = onDismiss ?? dismissLocally;
  const [mode, setMode] = useViewPreference("setup");
  if (!readiness || dismissed) return null;
  const steps = buildConfigSteps(workspaceId, readiness, modules);
  const next = steps.find((step) => !step.done);
  if (!next) return null;
  const doneCount = steps.filter((step) => step.done).length;
  const { expanded, collapsed } = setupDisplay(mode, active);
  return (
    <section className="grid gap-2 p-4" aria-labelledby="team-setup-checklist">
      <SetupProgress
        total={steps.length}
        done={doneCount}
        collapsed={collapsed}
        toggle={() => setMode(collapsed ? "next" : "closed")}
        dismiss={dismiss}
      />
      {!collapsed && (
        <>
          {expanded ? (
            <ul className="grid -mx-2">
              {steps.map((step) => (
                <SetupChecklistRow
                  key={step.id}
                  label={t(step.labelKey)}
                  done={step.done}
                  to={canManage ? step.to : undefined}
                  search={step.search}
                  hash={step.hash}
                />
              ))}
            </ul>
          ) : (
            <p className="text-sm leading-5 text-muted-foreground">
              {t(next.benefit)}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {canManage && !expanded && (
              <Button
                variant="outline"
                size="sm"
                render={
                  <Link to={next.to} search={next.search} hash={next.hash} />
                }
              >
                {t(next.labelKey)}
              </Button>
            )}
            <Button
              type="button"
              variant="link"
              size="sm"
              className="h-auto p-0 text-muted-foreground hover:text-foreground"
              aria-expanded={expanded}
              onClick={() => setMode(expanded ? "next" : "all")}
            >
              {t(expanded ? "team.desk.less" : "team.desk.allSteps")}
            </Button>
          </div>
        </>
      )}
    </section>
  );
}

function setupDisplay(mode: string | null, active: boolean) {
  return {
    expanded: mode === "all",
    collapsed: mode === null ? active : mode === "closed",
  };
}
