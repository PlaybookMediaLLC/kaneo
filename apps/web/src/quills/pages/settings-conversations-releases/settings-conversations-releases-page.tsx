import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { TeamStateView } from "../../team/team-state-view";
import { PageFrame } from "../../ui/page-frame";
import { Button, SettingsPage } from "../../ui/upstream";
import { CreateReleaseDialog } from "./create-release-dialog";
import { ReleaseDetailInspector } from "./release-detail-inspector";
import { resolveEvalGateState } from "./release-helpers";
import { ReleaseList } from "./release-list";
import { ReleaseStatusBanner } from "./release-status-banner";
import { useReleasesPage } from "./use-releases-page";

export interface SettingsConversationsReleasesPageProps {
  workspaceId: string;
  params: Record<string, string>;
  search: Record<string, unknown>;
}

export function SettingsConversationsReleasesPage({
  workspaceId,
}: SettingsConversationsReleasesPageProps) {
  const { t } = useTranslation("quills");
  const state = useReleasesPage(workspaceId);

  return (
    <PageFrame
      titleKey="qa-releases.releases.title"
      variant="app"
      landmark={false}
    >
      <SettingsPage
        title={t("qa-releases.releases.title")}
        description={t("qa-releases.releases.description")}
        actions={
          <Button
            type="button"
            size="sm"
            disabled={!state.canManage}
            onClick={() => {
              state.setCreateError(null);
              state.setCreateOpen(true);
            }}
          >
            <Plus className="size-3.5" aria-hidden="true" />
            {t("qa-releases.releases.createButton")}
          </Button>
        }
      >
        <TeamStateView
          loading={state.listQuery.isPending}
          problem={state.listQuery.error}
          onRetry={() => void state.listQuery.refetch()}
        >
          <ReleaseStatusBanner
            liveRelease={state.liveRelease}
            canaryRelease={state.canaryRelease}
            allReleases={state.releases}
            canManage={state.canManage}
            rollingBack={state.rollingBack}
            onRollback={state.handleRollback}
          />
          {state.selectedRelease ? (
            <ReleaseDetailInspector
              release={state.selectedRelease}
              detail={state.detailQuery.data}
              diff={state.diffQuery.data}
              diffLoading={state.diffQuery.isPending}
              diffProblem={state.diffQuery.error}
              latestEval={state.latestEval}
              allReleases={state.releases}
              evalState={resolveEvalGateState(
                state.selectedRelease,
                state.evalRunsById,
              )}
              canManage={state.canManage}
              runningEval={state.runningEval}
              promoting={state.promoting}
              rollingBack={state.rollingBack}
              onRetryDiff={() => void state.diffQuery.refetch()}
              onRunEval={(id) => void state.handleRunEval(id)}
              onPromote={(id, status, pct) =>
                void state.handlePromote(id, status, pct)
              }
              onRollback={state.handleRollback}
            />
          ) : null}
          <ReleaseList
            releases={state.releases}
            selectedId={state.selectedRelease?.id ?? null}
            evalRunsById={state.evalRunsById}
            onSelect={state.setSelectedId}
          />
        </TeamStateView>
      </SettingsPage>
      <CreateReleaseDialog
        open={state.createOpen}
        saving={state.creating}
        errorMessage={state.createError}
        onOpenChange={state.setCreateOpen}
        onSubmit={state.handleCreate}
      />
    </PageFrame>
  );
}
