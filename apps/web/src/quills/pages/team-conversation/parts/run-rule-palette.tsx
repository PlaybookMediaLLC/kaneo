import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useListRunnableWorkflows } from "../../../hooks/team/use-list-runnable-workflows";
import { useRunWorkflowManually } from "../../../hooks/team/use-run-workflow-manually";
import { useTeamRuntime } from "../../../team/runtime";
import { CommandPalette } from "../../../ui/inbox/command-palette";
import { toast } from "../../../ui/upstream";

export interface RunRulePaletteProps {
  conversationId: string;
  onClose: () => void;
}

export function RunRulePalette({
  conversationId,
  onClose,
}: RunRulePaletteProps) {
  const { t } = useTranslation("quills");
  const { workspaceId, viewer } = useTeamRuntime();
  const list = useListRunnableWorkflows({ param: { workspaceId } }, viewer);
  const run = useRunWorkflowManually(viewer);
  const [query, setQuery] = useState("");
  const problem = list.error ?? run.error;
  const loading = list.isFetching || run.isPending;
  const matches = list.data?.workflows.filter((rule) =>
    rule.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
  );
  return (
    <CommandPalette
      open
      onOpenChange={(open) => {
        if (!open && !run.isPending) onClose();
      }}
      label={t("automation.runRule")}
      placeholder={t("automation.searchRules")}
      description={t("automation.manualHelp")}
      emptyLabel={t("automation.noLive")}
      query={query}
      onQueryChange={setQuery}
      items={loading || problem ? [] : (matches ?? [])}
      getKey={(rule) => rule.id}
      renderItem={(rule) => rule.name}
      loading={loading}
      problem={problem}
      onRetry={() => {
        run.reset();
        void list.refetch();
      }}
      onSelect={(rule) => {
        if (run.isPending) return;
        run.mutate(
          {
            param: { workspaceId, workflowId: rule.id },
            json: { conversationId },
          },
          {
            onSuccess: () => {
              toast.success(t("automation.queued", { name: rule.name }));
              onClose();
            },
          },
        );
      }}
    />
  );
}
