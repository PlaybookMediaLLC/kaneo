import { useTranslation } from "react-i18next";
import { useCreateHelpCenterRedirectRule } from "../../../hooks/team/use-create-help-center-redirect-rule";
import { useDeleteHelpCenterRedirectRule } from "../../../hooks/team/use-delete-help-center-redirect-rule";
import { useGetHelpCenterSettings } from "../../../hooks/team/use-get-help-center-settings";
import { useListHelpCenterArticles } from "../../../hooks/team/use-list-help-center-articles";
import { useListHelpCenterCategories } from "../../../hooks/team/use-list-help-center-categories";
import { useListHelpCenterRedirectRules } from "../../../hooks/team/use-list-help-center-redirect-rules";
import { useUpdateHelpCenterSettings } from "../../../hooks/team/use-update-help-center-settings";
import { useTeamRuntime } from "../../../team/runtime";
import { TeamStateView } from "../../../team/team-state-view";
import { toast } from "../../../ui/upstream";
import { HcRedirectsCard } from "./hc-redirects-card";
import { HcSettingsCard } from "./hc-settings-card";

export interface HcSettingsTabProps {
  workspaceId: string;
}

function errorKey(
  err: unknown,
  fallback:
    | "content-admin.common.saveFailed"
    | "content-admin.common.actionFailed",
) {
  return (err as { kind?: string } | null)?.kind === "noAccess"
    ? "settings.saveDenied"
    : fallback;
}

export function HcSettingsTab({ workspaceId }: HcSettingsTabProps) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();
  const settings = useGetHelpCenterSettings({ param: { workspaceId } }, viewer);
  const rules = useListHelpCenterRedirectRules(
    { param: { workspaceId }, query: { limit: "100" } },
    viewer,
  );
  const articles = useListHelpCenterArticles(
    { param: { workspaceId }, query: { status: "published", limit: "100" } },
    viewer,
  );
  const categories = useListHelpCenterCategories(
    { param: { workspaceId }, query: { deleted: "false", limit: "100" } },
    viewer,
  );
  const updateSettings = useUpdateHelpCenterSettings(viewer);
  const createRule = useCreateHelpCenterRedirectRule(viewer);
  const deleteRule = useDeleteHelpCenterRedirectRule(viewer);

  return (
    <TeamStateView
      loading={settings.isLoading || rules.isLoading}
      problem={settings.error ?? rules.error ?? null}
      onRetry={() => {
        void settings.refetch();
        void rules.refetch();
      }}
    >
      <div className="flex flex-col gap-4">
        {settings.data ? (
          <HcSettingsCard
            key={settings.data.homepageTitle}
            settings={settings.data}
            busy={updateSettings.isPending}
            onSave={async (json) => {
              try {
                await updateSettings.mutateAsync({
                  param: { workspaceId },
                  json,
                });
                toast.success(t("content-admin.hc.settings.saved"));
              } catch (err) {
                toast.error(
                  t(errorKey(err, "content-admin.common.saveFailed")),
                );
              }
            }}
          />
        ) : null}
        <HcRedirectsCard
          rules={rules.data?.rules ?? []}
          articles={articles.data?.articles ?? []}
          categories={categories.data?.categories ?? []}
          busy={createRule.isPending || deleteRule.isPending}
          onCreate={async (json) => {
            try {
              await createRule.mutateAsync({ param: { workspaceId }, json });
              toast.success(t("content-admin.hc.redirects.saved"));
            } catch (err) {
              toast.error(t(errorKey(err, "content-admin.common.saveFailed")));
            }
          }}
          onDelete={async (ruleId) => {
            try {
              await deleteRule.mutateAsync({ param: { workspaceId, ruleId } });
              toast.success(t("content-admin.hc.redirects.deleted"));
            } catch (err) {
              toast.error(
                t(errorKey(err, "content-admin.common.actionFailed")),
              );
            }
          }}
        />
      </div>
    </TeamStateView>
  );
}
