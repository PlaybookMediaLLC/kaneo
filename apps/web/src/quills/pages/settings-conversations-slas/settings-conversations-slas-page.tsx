import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useArchiveSlaPolicy } from "../../hooks/team/use-archive-sla-policy";
import { useCreateSlaPolicy } from "../../hooks/team/use-create-sla-policy";
import { useGetSlaOfficeHours } from "../../hooks/team/use-get-sla-office-hours";
import { useListSlaPolicies } from "../../hooks/team/use-list-sla-policies";
import { useRestoreSlaPolicy } from "../../hooks/team/use-restore-sla-policy";
import { useUpdateSlaPolicy } from "../../hooks/team/use-update-sla-policy";
import { useTeamRuntime } from "../../team/runtime";
import { teamHref } from "../../team/team-href";
import { TeamStateView } from "../../team/team-state-view";
import { PageFrame } from "../../ui/page-frame";
import {
  Button,
  ConfirmDialog,
  SettingsNote,
  SettingsPage,
  toast,
} from "../../ui/upstream";
import { SlaPolicyTabs } from "./parts/sla-policy-tabs";
import { SlaPolicyDialog, type SlaPolicyPayload } from "./sla-policy-dialog";
import type { SlaPolicy } from "./sla-types";

export interface SettingsConversationsSlasPageProps {
  workspaceId: string;
  params: Record<string, string>;
  search: Record<string, unknown>;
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
      runSlaToast(
        () =>
          editing
            ? updatePolicy.mutateAsync({ param: byId(editing.id), json })
            : createPolicy.mutateAsync({ param: { workspaceId }, json }),
        t(editing ? "support-ops.slas.updated" : "support-ops.slas.created"),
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
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>
                {officeHoursEnabled
                  ? t("support-ops.slas.officeHoursEnabled")
                  : t("support-ops.slas.officeHoursDisabled")}
              </span>
              <a
                href={teamHref(workspaceId, "/settings/conversations/general")}
                className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
              >
                {t("support-ops.slas.configureOfficeHours")}
              </a>
            </span>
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
