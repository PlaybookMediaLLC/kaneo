import { useTranslation } from "react-i18next";
import type { PortalProblem } from "../../core/types";
import {
  useDeleteAssistantProviderKeys,
  useGetAssistantBudget,
  usePutAssistantProviderKeys,
  useUpdateAssistantBudget,
} from "../../hooks/team/use-assistant-budget";
import { useTeamRuntime } from "../../team/runtime";
import { TeamStateView } from "../../team/team-state-view";
import { PageFrame } from "../../ui/page-frame";
import { SettingsPage, toast } from "../../ui/upstream";
import {
  BudgetCapsForm,
  type BudgetCapsValues,
} from "./parts/budget-caps-form";
import { BudgetSummaryCards } from "./parts/budget-summary-cards";
import {
  ProviderKeysSection,
  type ProviderKeysInput,
} from "./parts/provider-keys-section";
import { SpendBreakdownTables } from "./parts/spend-breakdown-tables";

export interface SettingsConversationsBudgetPageProps {
  workspaceId: string;
  params: Record<string, string>;
  search: Record<string, unknown>;
}

export function SettingsConversationsBudgetPage({
  workspaceId,
}: SettingsConversationsBudgetPageProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const canManage = team.permissions.manageSettings;
  const budgetQuery = useGetAssistantBudget(
    { param: { workspaceId } },
    team.viewer,
  );
  const updateBudget = useUpdateAssistantBudget(team.viewer);
  const putKeys = usePutAssistantProviderKeys(team.viewer);
  const deleteKeys = useDeleteAssistantProviderKeys(team.viewer);
  const data = budgetQuery.data;

  const problemMessage = (error: unknown, fallbackKey: string) => {
    const problem = error as Partial<PortalProblem> | null;
    if (problem?.detail) return problem.detail;
    if (problem?.kind === "conflict")
      return t("ai-studio.budget.encryptionNotConfigured");
    return t(fallbackKey);
  };

  const handleSaveCaps = async (values: BudgetCapsValues) => {
    try {
      await updateBudget.mutateAsync({ param: { workspaceId }, json: values });
      toast.success(t("ai-studio.budget.capsSaved"));
    } catch (error) {
      const problem = error as Partial<PortalProblem> | null;
      toast.error(problem?.detail || t("ai-studio.common.saveFailed"));
    }
  };

  const handleSaveKey = async (values: ProviderKeysInput) => {
    try {
      await putKeys.mutateAsync({ param: { workspaceId }, json: values });
      toast.success(t("ai-studio.budget.keySaved"));
    } catch (error) {
      toast.error(problemMessage(error, "ai-studio.common.saveFailed"));
    }
  };

  const handleRemoveKey = async () => {
    try {
      await deleteKeys.mutateAsync({ param: { workspaceId } });
      toast.success(t("ai-studio.budget.keyRemoved"));
    } catch {
      toast.error(t("ai-studio.common.deleteFailed"));
    }
  };

  return (
    <PageFrame titleKey="ai-studio.budget.title" variant="app" landmark={false}>
      <SettingsPage
        title={t("ai-studio.budget.title")}
        description={t("ai-studio.budget.description")}
      >
        <TeamStateView
          loading={budgetQuery.isPending}
          problem={budgetQuery.error}
          onRetry={() => void budgetQuery.refetch()}
        >
          {data ? (
            <>
              <BudgetSummaryCards usage={data.usage} />
              <BudgetCapsForm
                config={data.config}
                canManage={canManage}
                saving={updateBudget.isPending}
                onSave={handleSaveCaps}
              />
              <ProviderKeysSection
                provider={data.provider}
                canManage={canManage}
                saving={putKeys.isPending}
                removing={deleteKeys.isPending}
                onSaveKey={handleSaveKey}
                onRemoveKey={handleRemoveKey}
              />
              <SpendBreakdownTables
                workspaceId={workspaceId}
                byStep={data.usage.byStep}
                topConversations={data.usage.topConversations}
              />
            </>
          ) : null}
        </TeamStateView>
      </SettingsPage>
    </PageFrame>
  );
}
