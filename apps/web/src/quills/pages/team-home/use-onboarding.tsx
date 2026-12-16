import { ChevronDown } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useTeamRuntime } from "../../team/runtime";
import { GetStarted } from "./parts/get-started";
import {
  SetupChecklist,
  hasPendingSupportSetup,
} from "./parts/setup-checklist";
import { useSetupChecklistDismissed } from "./setup-checklist-storage";
import type { Overview } from "./use-overview";
export function useOnboarding({
  setup,
  modules,
  boards,
  data,
  totals,
}: Overview) {
  const { workspaceId, viewer, permissions } = useTeamRuntime();
  const { t } = useTranslation("quills");
  const [dismissed, dismiss] = useSetupChecklistDismissed(
    workspaceId,
    viewer.id,
  );
  const active = Boolean(
    data?.feedback.reviewCount ||
    data?.feedback.completeCount ||
    totals?.openConversations ||
    totals?.openTickets,
  );
  const pending = hasPendingSupportSetup(setup?.readiness, modules);
  const support = pending && !dismissed;
  const founder = permissions.manageSettings && !setup?.dismissed;
  if (!setup || !(support || founder)) return null;
  return (
    <div className="divide-y rounded-xl border">
      {support && (
        <SetupChecklist
          workspaceId={workspaceId}
          readiness={setup.readiness}
          modules={modules}
          dismissed={dismissed}
          onDismiss={dismiss}
          active={active}
        />
      )}
      {founder && (
        <details className="group p-4 text-sm [&_summary]:flex [&_summary]:cursor-pointer [&_summary]:items-center [&_summary]:gap-1">
          <summary>
            <ChevronDown aria-hidden className="size-4" />
            {t("team.home.start.title")}
          </summary>
          <GetStarted
            workspaceId={workspaceId}
            boards={boards.error ? undefined : boards.data?.items}
            setupState={setup}
          />
        </details>
      )}
    </div>
  );
}
