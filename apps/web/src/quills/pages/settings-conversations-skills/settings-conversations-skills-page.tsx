import { BookOpen, Plus } from "lucide-react";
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
import { SkillDialog } from "./parts/skill-dialog";
import { SkillRow } from "./parts/skill-row";
import { useAvailableTools } from "./use-available-tools";
import { useSkillsPage } from "./use-skills-page";

export interface SettingsConversationsSkillsPageProps {
  workspaceId: string;
  params: Record<string, string>;
  search: Record<string, unknown>;
}

export function SettingsConversationsSkillsPage({
  workspaceId,
}: SettingsConversationsSkillsPageProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const canManage = team.permissions.manageSettings;
  const page = useSkillsPage(workspaceId, team.viewer);
  const tools = useAvailableTools(workspaceId, team.viewer, page.dialogOpen);
  const items = page.skillsQuery.data?.items ?? [];

  return (
    <PageFrame titleKey="ai-studio.skills.title" variant="app" landmark={false}>
      <SettingsPage
        title={t("ai-studio.skills.title")}
        description={t("ai-studio.skills.description")}
        actions={
          canManage ? (
            <Button type="button" size="sm" onClick={page.openCreate}>
              <Plus className="size-3.5" aria-hidden="true" />
              {t("ai-studio.skills.new")}
            </Button>
          ) : undefined
        }
      >
        <TeamStateView
          loading={page.skillsQuery.isPending}
          problem={page.skillsQuery.error}
          onRetry={() => void page.skillsQuery.refetch()}
        >
          <SettingsSection
            title={t("ai-studio.skills.sectionTitle")}
            description={t("ai-studio.skills.sectionDescription")}
          >
            <SettingsCard>
              {items.length === 0 ? (
                <div role="status">
                  <SettingsEmpty
                    icon={<BookOpen aria-hidden="true" />}
                    title={t("ai-studio.skills.emptyTitle")}
                    description={t("ai-studio.skills.emptyDescription")}
                    action={
                      canManage ? (
                        <Button
                          type="button"
                          size="sm"
                          onClick={page.openCreate}
                        >
                          {t("ai-studio.skills.new")}
                        </Button>
                      ) : undefined
                    }
                  />
                </div>
              ) : (
                items.map((skill) => (
                  <SkillRow
                    key={skill.id}
                    skill={skill}
                    canManage={canManage}
                    onToggle={page.handleToggle}
                    onEdit={page.openEdit}
                    onDelete={page.setToDelete}
                  />
                ))
              )}
            </SettingsCard>
          </SettingsSection>
        </TeamStateView>
      </SettingsPage>
      <SkillDialog
        open={page.dialogOpen}
        skill={page.editing}
        builtinTools={tools.builtinTools}
        connectorTools={tools.connectorTools}
        onOpenChange={page.setDialogOpen}
        onSubmit={page.handleSave}
      />
      <ConfirmDialog
        open={Boolean(page.toDelete)}
        onOpenChange={(open) => !open && page.setToDelete(null)}
        title={t("ai-studio.skills.deleteTitle")}
        description={
          page.toDelete
            ? t("ai-studio.skills.deleteDescription", {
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
