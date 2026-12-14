import { useTranslation } from "react-i18next";
import type { PortalProblem } from "../../core/types";
import { useDeleteAssistantProviderKeys } from "../../hooks/team/use-delete-assistant-provider-keys";
import { useGetAssistantBudget } from "../../hooks/team/use-get-assistant-budget";
import { useSetAssistantProviderKeys } from "../../hooks/team/use-set-assistant-provider-keys";
import { useUpdateAssistantBudget } from "../../hooks/team/use-update-assistant-budget";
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
import { SpendBarChart } from "./parts/spend-bar-chart";
import { SpendBreakdownTables } from "./parts/spend-breakdown-tables";

export interface SettingsConversationsBudgetPageProps {
  workspaceId: string;
  params: Record<string, string>;
  search: Record<string, unknown>;
}

function asProblem(error: unknown): PortalProblem {
  if (typeof error === "object" && error !== null && "kind" in error) {
    return error as PortalProblem;
  }
  return { kind: "failed" };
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
  const setKeys = useSetAssistantProviderKeys(team.viewer);
  const deleteKeys = useDeleteAssistantProviderKeys(team.viewer);
  const data = budgetQuery.data;

  const handleSaveCaps = async (
    values: BudgetCapsValues,
  ): Promise<PortalProblem | void> => {
    try {
      await updateBudget.mutateAsync({ param: { workspaceId }, json: values });
      toast.success(t("ai-studio.budget.capsSaved"));
    } catch (error) {
      const problem = asProblem(error);
      toast.error(problem.detail || t("ai-studio.common.saveFailed"));
      return problem;
    }
  };

  const handleSaveKey = async (
    values: ProviderKeysInput,
  ): Promise<PortalProblem | void> => {
    try {
      await setKeys.mutateAsync({ param: { workspaceId }, json: values });
      toast.success(t("ai-studio.budget.keySaved"));
    } catch (error) {
      const problem = asProblem(error);
      toast.error(
        problem.detail ||
          (problem.kind === "conflict"
            ? t("ai-studio.budget.encryptionNotConfigured")
            : t("ai-studio.common.saveFailed")),
      );
      return problem;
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
              <BudgetSummaryCards usage={data.usage} config={data.config} />
              <SpendBarChart byStep={data.usage.byStep} />
              <BudgetCapsForm
                config={data.config}
                canManage={canManage}
                onSave={handleSaveCaps}
              />
              <ProviderKeysSection
                provider={data.provider}
                canManage={canManage}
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
