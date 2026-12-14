import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useGetOperatorOverview } from "../../hooks/team/use-get-operator-overview";
import { useTeamRuntime } from "../../team/runtime";
import { TeamStateView } from "../../team/team-state-view";
import { ListHeader } from "../../ui/inbox/list-header";
import { PageFrame } from "../../ui/page-frame";
import { Badge, Tabs, TabsList, TabsPanel, TabsTab } from "../../ui/upstream";
import { OperatorChatTab } from "./operator-chat-tab";
import { OperatorOverviewStrip } from "./operator-overview-strip";
import { OperatorProposalDialog } from "./operator-proposal-dialog";
import { OperatorProposalsTab } from "./operator-proposals-tab";
import type { OperatorWindowDays, ProposalDraftSeed } from "./operator-types";

type OperatorTab = "chat" | "proposals";

export interface TeamOperatorPageProps {
  workspaceId: string;
  params: Record<string, string>;
  search: Record<string, unknown>;
}

export function TeamOperatorPage({ workspaceId }: TeamOperatorPageProps) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();
  const [tab, setTab] = useState<OperatorTab>("chat");
  const [windowDays, setWindowDays] = useState<OperatorWindowDays>(14);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [proposalSeed, setProposalSeed] = useState<ProposalDraftSeed | null>(
    null,
  );

  const overviewQuery = useGetOperatorOverview(
    { param: { workspaceId }, query: { days: String(windowDays) } },
    viewer,
  );

  const openProposalDialog = (seed: ProposalDraftSeed | null) => {
    setProposalSeed(seed);
    setDialogOpen(true);
  };

  const pendingCount = overviewQuery.data?.summary.pendingProposals ?? 0;

  return (
    <PageFrame titleKey="operator.title" variant="app" landmark={false}>
      <ListHeader title={t("operator.title")} />
      <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-6 py-4">
        <TeamStateView
          loading={overviewQuery.isPending}
          problem={overviewQuery.error}
          onRetry={() => void overviewQuery.refetch()}
        >
          <OperatorOverviewStrip
            windowDays={windowDays}
            onWindowChange={setWindowDays}
            overview={overviewQuery.data}
            onDraftFromPriority={(seed) => openProposalDialog(seed)}
          />
        </TeamStateView>

        <Tabs
          value={tab}
          onValueChange={(value) => setTab(value as OperatorTab)}
        >
          <TabsList>
            <TabsTab value="chat">{t("operator.tabs.chat")}</TabsTab>
            <TabsTab value="proposals">
              <span>{t("operator.tabs.proposals")}</span>
              {pendingCount > 0 ? (
                <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-xs">
                  {pendingCount}
                </Badge>
              ) : null}
            </TabsTab>
          </TabsList>

          <TabsPanel value="chat" className="pt-4">
            {tab === "chat" ? (
              <OperatorChatTab
                workspaceId={workspaceId}
                onCreateProposalFromSuggestion={(seed) =>
                  openProposalDialog(seed)
                }
              />
            ) : null}
          </TabsPanel>

          <TabsPanel value="proposals" className="pt-4">
            {tab === "proposals" ? (
              <OperatorProposalsTab
                workspaceId={workspaceId}
                onNewProposal={() => openProposalDialog(null)}
              />
            ) : null}
          </TabsPanel>
        </Tabs>
      </div>

      <OperatorProposalDialog
        workspaceId={workspaceId}
        open={dialogOpen}
        seed={proposalSeed}
        onOpenChange={setDialogOpen}
        onCreated={() => setTab("proposals")}
      />
    </PageFrame>
  );
}
