import { useState } from "react";
import { useTranslation } from "react-i18next";
import { exportStatusSubscribers } from "../../../api/team/export-status-subscribers";
import type { Viewer } from "../../../core/types";
import { useAddStatusSubscriber } from "../../../hooks/team/use-add-status-subscriber";
import { useCreateStatusTemplate } from "../../../hooks/team/use-create-status-template";
import { useDeleteStatusTemplate } from "../../../hooks/team/use-delete-status-template";
import { useImportStatusSubscribers } from "../../../hooks/team/use-import-status-subscribers";
import { useListStatusSubscribers } from "../../../hooks/team/use-list-status-subscribers";
import { useListStatusTemplates } from "../../../hooks/team/use-list-status-templates";
import { useRemoveStatusSubscriber } from "../../../hooks/team/use-remove-status-subscriber";
import { useTeamRuntime } from "../../../team/runtime";
import { TeamStateView } from "../../../team/team-state-view";
import { toast, useDebouncedValue } from "../../../ui/upstream";
import {
  downloadSubscribersCsv,
  statusMutationErrorKey,
  type IncidentImpactValue,
} from "../status-labels";
import { StatusSubscribersCard } from "./status-subscribers-card";
import { StatusTemplatesCard } from "./status-templates-card";

export interface StatusSubscribersTabProps {
  workspaceId: string;
}

async function runToastTask(
  task: () => Promise<unknown>,
  t: (key: string) => string,
  fallback:
    | "content-admin.common.saveFailed"
    | "content-admin.common.actionFailed",
  successKey?: string,
) {
  try {
    await task();
    if (successKey) toast.success(t(successKey));
  } catch (err) {
    toast.error(t(statusMutationErrorKey(err, fallback)));
  }
}

function useTemplateActions(workspaceId: string, viewer: Viewer) {
  const { t } = useTranslation("quills");
  const createTpl = useCreateStatusTemplate(viewer);
  const deleteTpl = useDeleteStatusTemplate(viewer);
  return {
    tplBusy: createTpl.isPending || deleteTpl.isPending,
    createTemplate: (json: {
      name: string;
      title: string;
      body: string;
      impact: IncidentImpactValue;
    }) =>
      runToastTask(
        () => createTpl.mutateAsync({ param: { workspaceId }, json }),
        t,
        "content-admin.common.saveFailed",
        "content-admin.status.templates.createdToast",
      ),
    deleteTemplate: (templateId: string) =>
      runToastTask(
        () => deleteTpl.mutateAsync({ param: { workspaceId, templateId } }),
        t,
        "content-admin.common.actionFailed",
        "content-admin.status.templates.deletedToast",
      ),
  };
}

async function runExportCsv(workspaceId: string, t: (key: string) => string) {
  await runToastTask(
    async () => {
      const data = await exportStatusSubscribers({ param: { workspaceId } });
      downloadSubscribersCsv(data.subscribers);
    },
    t,
    "content-admin.common.actionFailed",
    "content-admin.status.subscribers.exportedToast",
  );
}

function useSubscriberActions(workspaceId: string, viewer: Viewer) {
  const { t } = useTranslation("quills");
  const [exportBusy, setExportBusy] = useState(false);
  const addSub = useAddStatusSubscriber(viewer);
  const importSubs = useImportStatusSubscribers(viewer);
  const removeSub = useRemoveStatusSubscriber(viewer);
  const param = { workspaceId };

  const exportCsv = async () => {
    if (exportBusy) return;
    setExportBusy(true);
    try {
      await runExportCsv(workspaceId, t);
    } finally {
      setExportBusy(false);
    }
  };

  const bulkImport = (emails: string[]) =>
    runToastTask(
      async () => {
        const res = await importSubs.mutateAsync({ param, json: { emails } });
        toast.success(
          t("content-admin.status.subscribers.importedToast", {
            imported: res.imported,
            skipped: res.skipped,
          }),
        );
      },
      t,
      "content-admin.common.saveFailed",
    );

  return {
    addBusy: addSub.isPending,
    importBusy: importSubs.isPending,
    exportBusy,
    addSubscriber: (email: string) =>
      runToastTask(
        () => addSub.mutateAsync({ param, json: { email } }),
        t,
        "content-admin.common.saveFailed",
        "content-admin.status.subscribers.addedToast",
      ),
    removeSubscriber: (principalId: string) =>
      void runToastTask(
        () => removeSub.mutateAsync({ param: { workspaceId, principalId } }),
        t,
        "content-admin.common.actionFailed",
      ),
    bulkImport,
    exportCsv,
  };
}

export function StatusSubscribersTab({
  workspaceId,
}: StatusSubscribersTabProps) {
  const { viewer } = useTeamRuntime();
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search.trim(), 250);

  const templates = useListStatusTemplates(
    { param: { workspaceId }, query: { limit: "50" } },
    viewer,
  );
  const subscribers = useListStatusSubscribers(
    {
      param: { workspaceId },
      query: { search: debouncedSearch || undefined, limit: "50" },
    },
    viewer,
  );
  const tplActions = useTemplateActions(workspaceId, viewer);
  const subActions = useSubscriberActions(workspaceId, viewer);

  return (
    <TeamStateView
      loading={templates.isLoading || subscribers.isLoading}
      problem={templates.error ?? subscribers.error ?? null}
      onRetry={() => {
        void templates.refetch();
        void subscribers.refetch();
      }}
    >
      <div className="flex flex-col gap-4">
        <StatusTemplatesCard
          templates={templates.data?.templates ?? []}
          busy={tplActions.tplBusy}
          onCreate={tplActions.createTemplate}
          onDelete={tplActions.deleteTemplate}
        />
        <StatusSubscribersCard
          subscribers={subscribers.data?.subscribers ?? []}
          search={search}
          addBusy={subActions.addBusy}
          importBusy={subActions.importBusy}
          exportBusy={subActions.exportBusy}
          onSearchChange={setSearch}
          onAdd={subActions.addSubscriber}
          onBulkImport={subActions.bulkImport}
          onExportCsv={() => void subActions.exportCsv()}
          onRemove={subActions.removeSubscriber}
        />
      </div>
    </TeamStateView>
  );
}
