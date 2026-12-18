import { ChevronDown } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useTeamRuntime } from "../../team/runtime";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "../../ui/upstream";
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
        <Collapsible className="p-4 text-sm">
          <CollapsibleTrigger className="flex w-full items-center gap-1 text-start data-panel-open:[&_svg]:rotate-180">
            <ChevronDown
              aria-hidden="true"
              className="size-4 shrink-0 transition-transform duration-150 motion-reduce:transition-none"
            />
            {t("team.home.start.title")}
          </CollapsibleTrigger>
          <CollapsiblePanel>
            <GetStarted
              workspaceId={workspaceId}
              boards={boards.error ? undefined : boards.data?.items}
              setupState={setup}
            />
          </CollapsiblePanel>
        </Collapsible>
      )}
    </div>
  );
}
