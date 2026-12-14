import { Plug, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useTeamRuntime } from "../../team/runtime";
import { TeamStateView } from "../../team/team-state-view";
import { PageFrame } from "../../ui/page-frame";
import {
  Button,
  ConfirmDialog,
  SettingsCard,
  SettingsEmpty,
  SettingsPage,
  SettingsSection,
} from "../../ui/upstream";
import { ConnectorDialog } from "./parts/connector-dialog";
import { ConnectorPolicyInspector } from "./parts/connector-policy-inspector";
import { ConnectorRow } from "./parts/connector-row";
import { useConnectorsPage } from "./use-connectors-page";

export interface SettingsConversationsConnectorsPageProps {
  workspaceId: string;
  params: Record<string, string>;
  search: Record<string, unknown>;
}

export function SettingsConversationsConnectorsPage({
  workspaceId,
}: SettingsConversationsConnectorsPageProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const canManage = team.permissions.manageSettings;
  const page = useConnectorsPage(workspaceId, team.viewer);
  const items = page.listQuery.data?.items ?? [];

  return (
    <PageFrame
      titleKey="ai-studio.connectors.title"
      variant="app"
      landmark={false}
    >
      <SettingsPage
        title={t("ai-studio.connectors.title")}
        description={t("ai-studio.connectors.description")}
        actions={
          canManage ? (
            <Button type="button" size="sm" onClick={page.openCreate}>
              <Plus className="size-3.5" aria-hidden="true" />
              {t("ai-studio.connectors.new")}
            </Button>
          ) : undefined
        }
      >
        <TeamStateView
          loading={page.listQuery.isPending}
          problem={page.listQuery.error}
          onRetry={() => void page.listQuery.refetch()}
        >
          <SettingsSection
            title={t("ai-studio.connectors.sectionTitle")}
            description={t("ai-studio.connectors.sectionDescription")}
          >
            <SettingsCard>
              {items.length === 0 ? (
                <div role="status">
                  <SettingsEmpty
                    icon={<Plug aria-hidden="true" />}
                    title={t("ai-studio.connectors.emptyTitle")}
                    description={t("ai-studio.connectors.emptyDescription")}
                    action={
                      canManage ? (
                        <Button
                          type="button"
                          size="sm"
                          onClick={page.openCreate}
                        >
                          {t("ai-studio.connectors.new")}
                        </Button>
                      ) : undefined
                    }
                  />
                </div>
              ) : (
                items.map((connector) => (
                  <ConnectorRow
                    key={connector.id}
                    connector={connector}
                    selected={connector.id === page.activeId}
                    canManage={canManage}
                    refreshing={page.refreshingId === connector.id}
                    startingOAuth={page.oauthId === connector.id}
                    onSelect={page.setSelectedId}
                    onRefresh={(id) => void page.handleRefresh(id)}
                    onStartOAuth={(id) => void page.handleStartOAuth(id)}
                    onEdit={page.openEdit}
                    onDelete={page.setToDelete}
                  />
                ))
              )}
            </SettingsCard>
          </SettingsSection>
          {page.activeId ? (
            <TeamStateView
              loading={page.detailQuery.isPending}
              problem={page.detailQuery.error}
              onRetry={() => void page.detailQuery.refetch()}
            >
              {page.detailQuery.data ? (
                <ConnectorPolicyInspector
                  connector={page.detailQuery.data}
                  canManage={canManage}
                  saving={page.saving}
                  onSavePolicies={page.handleSavePolicies}
                />
              ) : null}
            </TeamStateView>
          ) : null}
        </TeamStateView>
      </SettingsPage>
      <ConnectorDialog
        open={page.dialogOpen}
        connector={page.editingConnector}
        onOpenChange={page.setDialogOpen}
        onSubmit={page.handleSave}
      />
      <ConfirmDialog
        open={Boolean(page.toDelete)}
        onOpenChange={(open) => !open && page.setToDelete(null)}
        title={t("ai-studio.connectors.deleteTitle")}
        description={
          page.toDelete
            ? t("ai-studio.connectors.deleteDescription", {
                name: page.toDelete.name,
              })
            : undefined
        }
        confirmLabel={t("ai-studio.common.delete")}
        pendingLabel={t("ai-studio.common.deleting")}
        pending={page.deleting}
        onConfirm={() => void page.handleDelete()}
      />
    </PageFrame>
  );
}
