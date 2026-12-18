import { Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { TeamStateView } from "../../team/team-state-view";
import { EmptyState } from "../../ui/empty-state";
import { ListHeader } from "../../ui/inbox/list-header";
import { PageFrame } from "../../ui/page-frame";
import { Button, MenuRadioGroup, MenuRadioItem } from "../../ui/upstream";
import { NewReleaseForm } from "./parts/new-release-form";
import { ReleaseDetailPanel } from "./parts/release-detail-panel";
import { ReleaseList } from "./parts/release-list";
import {
  RELEASE_STATUSES,
  type ReleaseFilter,
  useReleaseMutations,
  useReleaseViewState,
} from "./use-release-page";

export interface TeamReleasesPageProps {
  workspaceId: string;
  params: Record<string, string>;
  search: Record<string, unknown>;
}

export function TeamReleasesPage({
  workspaceId,
  search,
}: TeamReleasesPageProps) {
  const { t } = useTranslation("quills");
  const [filter, setFilter] = useState<ReleaseFilter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(search?.new === true);

  const statusLabels = {
    all: t("team-releases.status.all"),
    draft: t("team-releases.status.draft"),
    approved: t("team-releases.status.approved"),
    shipped: t("team-releases.status.shipped"),
  };
  const { list, items, activeId, detail, canManage } = useReleaseViewState(
    workspaceId,
    filter,
    selectedId,
  );
  const { handleCreate, handleApprove, approving } = useReleaseMutations(
    workspaceId,
    activeId,
    (id) => {
      setCreating(false);
      setSelectedId(id);
    },
  );
  const detailLoading = Boolean(activeId) && detail.isLoading;

  return (
    <PageFrame titleKey="team-releases.title" variant="app" landmark={false}>
      <ListHeader
        title={t("team-releases.title")}
        filters={
          <MenuRadioGroup
            value={filter}
            onValueChange={(value) => setFilter(value as ReleaseFilter)}
          >
            {RELEASE_STATUSES.map((status) => (
              <MenuRadioItem key={status} value={status}>
                {statusLabels[status]}
              </MenuRadioItem>
            ))}
          </MenuRadioGroup>
        }
        actions={
          canManage ? (
            <Button
              type="button"
              size="sm"
              aria-expanded={creating}
              onClick={() => setCreating((v) => !v)}
            >
              <Plus className="size-3.5" aria-hidden="true" />
              {t("team-releases.newRelease")}
            </Button>
          ) : undefined
        }
      />

      <div className="flex flex-col gap-4 px-6 pb-8">
        <p className="text-xs text-muted-foreground">
          {list.data
            ? t("team-releases.summary", list.data.summary)
            : t("team-releases.subtitle")}
        </p>
        {creating && canManage ? (
          <NewReleaseForm
            onSubmit={handleCreate}
            onCancel={() => setCreating(false)}
          />
        ) : null}
        <TeamStateView
          loading={list.isLoading}
          problem={list.error ?? null}
          onRetry={() => void list.refetch()}
        >
          {items.length === 0 ? (
            <EmptyState
              title={t("team-releases.empty")}
              description={t("team-releases.emptyHint")}
            />
          ) : (
            <div className="grid gap-4 lg:grid-cols-[minmax(0,320px)_1fr]">
              <ReleaseList
                items={items}
                activeId={activeId}
                statusLabels={statusLabels}
                onSelect={setSelectedId}
              />
              <div>
                <TeamStateView
                  loading={detailLoading}
                  problem={detail.error ?? null}
                  onRetry={() => void detail.refetch()}
                >
                  {detail.data ? (
                    <ReleaseDetailPanel
                      key={detail.data.release.id}
                      detail={detail.data}
                      canManage={canManage}
                      approving={approving}
                      onApprove={handleApprove}
                    />
                  ) : (
                    <p className="rounded-lg border border-dashed p-6 text-xs text-muted-foreground">
                      {t("team-releases.detail.selectPrompt")}
                    </p>
                  )}
                </TeamStateView>
              </div>
            </div>
          )}
        </TeamStateView>
      </div>
    </PageFrame>
  );
}
