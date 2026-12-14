import { Clock, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { SlaPolicy } from "../../api/team/sla-policies";
import {
  useArchiveSlaPolicy,
  useCreateSlaPolicy,
  useGetSlaOfficeHours,
  useListSlaPolicies,
  useRestoreSlaPolicy,
  useUpdateSlaPolicy,
} from "../../hooks/team/use-sla-policies";
import { useTeamRuntime } from "../../team/runtime";
import { TeamStateView } from "../../team/team-state-view";
import { PageFrame } from "../../ui/page-frame";
import {
  Button,
  ConfirmDialog,
  SettingsCard,
  SettingsEmpty,
  SettingsNote,
  SettingsPage,
  Tabs,
  TabsList,
  TabsPanel,
  TabsTab,
  toast,
} from "../../ui/upstream";
import { SlaPolicyDialog, type SlaPolicyPayload } from "./sla-policy-dialog";
import { SlaPolicyRow } from "./sla-policy-row";

export interface SettingsConversationsSlasPageProps {
  workspaceId: string;
  params: Record<string, string>;
  search: Record<string, unknown>;
}

function SlaPolicyTabs({
  activePolicies,
  archivedPolicies,
  canManage,
  restoring,
  onEdit,
  onArchive,
  onRestore,
}: {
  activePolicies: readonly SlaPolicy[];
  archivedPolicies: readonly SlaPolicy[];
  canManage: boolean;
  restoring: boolean;
  onEdit: (policy: SlaPolicy) => void;
  onArchive: (policy: SlaPolicy) => void;
  onRestore: (policy: SlaPolicy) => void;
}) {
  const { t } = useTranslation("quills");
  const [tab, setTab] = useState<"active" | "archived">("active");
  const renderList = (items: readonly SlaPolicy[], archived: boolean) => (
    <SettingsCard>
      {items.length === 0 ? (
        <SettingsEmpty
          icon={<Clock />}
          title={t(
            archived
              ? "support-ops.slas.emptyArchivedTitle"
              : "support-ops.slas.emptyActiveTitle",
          )}
          description={t(
            archived
              ? "support-ops.slas.emptyArchivedDescription"
              : "support-ops.slas.emptyActiveDescription",
          )}
        />
      ) : (
        items.map((policy) => (
          <SlaPolicyRow
            key={policy.id}
            policy={policy}
            canManage={canManage}
            restoring={restoring}
            onEdit={onEdit}
            onArchive={onArchive}
            onRestore={onRestore}
          />
        ))
      )}
    </SettingsCard>
  );

  return (
    <Tabs
      value={tab}
      onValueChange={(next) => setTab(next as "active" | "archived")}
    >
      <TabsList>
        <TabsTab value="active">
          {t("support-ops.slas.tabs.active")} ({activePolicies.length})
        </TabsTab>
        <TabsTab value="archived">
          {t("support-ops.slas.tabs.archived")} ({archivedPolicies.length})
        </TabsTab>
      </TabsList>
      <TabsPanel value="active" className="pt-3">
        {renderList(activePolicies, false)}
      </TabsPanel>
      <TabsPanel value="archived" className="pt-3">
        {renderList(archivedPolicies, true)}
      </TabsPanel>
    </Tabs>
  );
}

async function runSlaToast(
  work: () => Promise<unknown>,
  okMessage: string,
  errMessage: string,
): Promise<boolean> {
  try {
    await work();
    toast.success(okMessage);
    return true;
  } catch {
    toast.error(errMessage);
    return false;
  }
}

function useSlaActions(workspaceId: string) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();
  const createPolicy = useCreateSlaPolicy(viewer);
  const updatePolicy = useUpdateSlaPolicy(viewer);
  const archivePolicy = useArchiveSlaPolicy(viewer);
  const restorePolicy = useRestoreSlaPolicy(viewer);
  const byId = (slaPolicyId: string) => ({ workspaceId, slaPolicyId });

  return {
    saving: createPolicy.isPending || updatePolicy.isPending,
    archiving: archivePolicy.isPending,
    restoring: restorePolicy.isPending,
    save: (editing: SlaPolicy | null, json: SlaPolicyPayload) =>
      editing
        ? runSlaToast(
            () => updatePolicy.mutateAsync({ param: byId(editing.id), json }),
            t("support-ops.slas.updated"),
            t("support-ops.slas.saveFailed"),
          )
        : runSlaToast(
            () => createPolicy.mutateAsync({ param: { workspaceId }, json }),
            t("support-ops.slas.created"),
            t("support-ops.slas.saveFailed"),
          ),
    archive: (policy: SlaPolicy) =>
      runSlaToast(
        () => archivePolicy.mutateAsync({ param: byId(policy.id) }),
        t("support-ops.slas.archived"),
        t("support-ops.slas.archiveFailed"),
      ),
    restore: (policy: SlaPolicy) =>
      runSlaToast(
        () => restorePolicy.mutateAsync({ param: byId(policy.id) }),
        t("support-ops.slas.restored"),
        t("support-ops.slas.restoreFailed"),
      ),
  };
}

/** Settings › Conversations › SLA Policies: manage response & resolution targets. */
export function SettingsConversationsSlasPage({
  workspaceId,
}: SettingsConversationsSlasPageProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const canManage = team.permissions.manageSettings;
  const param = { workspaceId };
  const policiesQuery = useListSlaPolicies({ param }, team.viewer);
  const officeHoursQuery = useGetSlaOfficeHours({ param }, team.viewer);
  const slaActions = useSlaActions(workspaceId);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<SlaPolicy | null>(null);
  const [archiving, setArchiving] = useState<SlaPolicy | null>(null);

  const { activePolicies, archivedPolicies } = useMemo(() => {
    const items = policiesQuery.data?.items ?? [];
    return {
      activePolicies: items.filter((item) => item.archivedAt === null),
      archivedPolicies: items.filter((item) => item.archivedAt !== null),
    };
  }, [policiesQuery.data?.items]);

  const officeHoursEnabled = officeHoursQuery.data?.officeHoursEnabled ?? false;

  return (
    <PageFrame titleKey="support-ops.slas.title" variant="app" landmark={false}>
      <SettingsPage
        title={t("support-ops.slas.title")}
        description={t("support-ops.slas.description")}
        actions={
          canManage ? (
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setEditing(null);
                setDialogOpen(true);
              }}
            >
              <Plus className="size-4" />
              {t("support-ops.slas.newPolicy")}
            </Button>
          ) : null
        }
      >
        <TeamStateView
          loading={policiesQuery.isPending || officeHoursQuery.isPending}
          problem={policiesQuery.error ?? officeHoursQuery.error}
        >
          <SettingsNote>
            {officeHoursEnabled
              ? t("support-ops.slas.officeHoursEnabled")
              : t("support-ops.slas.officeHoursDisabled")}
          </SettingsNote>
          <SlaPolicyTabs
            activePolicies={activePolicies}
            archivedPolicies={archivedPolicies}
            canManage={canManage}
            restoring={slaActions.restoring}
            onEdit={(policy) => {
              setEditing(policy);
              setDialogOpen(true);
            }}
            onArchive={setArchiving}
            onRestore={(policy) => void slaActions.restore(policy)}
          />
        </TeamStateView>
        <SlaPolicyDialog
          open={dialogOpen}
          policy={editing}
          officeHoursEnabled={officeHoursEnabled}
          saving={slaActions.saving}
          onOpenChange={setDialogOpen}
          onSubmit={async (payload) => {
            if (await slaActions.save(editing, payload)) {
              setDialogOpen(false);
              setEditing(null);
            }
          }}
        />
        <ConfirmDialog
          open={Boolean(archiving)}
          onOpenChange={(open) => {
            if (!open) setArchiving(null);
          }}
          title={t("support-ops.slas.archiveTitle")}
          description={t("support-ops.slas.archiveDescription", {
            name: archiving?.name ?? "",
          })}
          confirmLabel={t("support-ops.slas.archive")}
          pendingLabel={t("support-ops.slas.archiving")}
          pending={slaActions.archiving}
          onConfirm={async () => {
            if (archiving && (await slaActions.archive(archiving))) {
              setArchiving(null);
            }
          }}
        />
      </SettingsPage>
    </PageFrame>
  );
}
