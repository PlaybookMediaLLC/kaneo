import { useTeamRuntime } from "../../team/runtime";
import { TeamStateView } from "../../team/team-state-view";
import { useViewPreference } from "../../team/use-view-preference";
import { PageFrame } from "../../ui/page-frame";
import { defaultFocus, readLayout } from "./layout";
import { OverviewPanel } from "./parts/overview-panel";
import { Toolbar } from "./parts/toolbar";

import { useOverview } from "./use-overview";
import { useDashboardView } from "./use-dashboard-view";
import { useOverviewSections } from "./use-overview-sections";
import { DashboardGrid } from "./parts/dashboard-grid";
import { RetryExtras } from "./parts/retry-extras";
import { WorkWeek } from "./parts/work-week";

export interface TeamHomePageProps {
  workspaceId: string;
  params: Record<string, string>;
  search: Record<string, unknown>;
}

export function TeamHomePage({ workspaceId }: TeamHomePageProps) {
  const { role, permissions, permissionsLoading } = useTeamRuntime();
  const source = useOverview(workspaceId);
  const { overview, data, setup, totals, modules, ready, boards } = source;
  const { scroll, panel, now, open, close } = useDashboardView(
    ready && !permissionsLoading,
  );
  const [saved, save] = useViewPreference("overview");
  const layout = readLayout(saved, defaultFocus(modules, role));
  const summary = {
    data,
    counts: totals,
    setup,
    now,
    onAnnounce: () => open("announce"),
  };
  const blocks = useOverviewSections(source, summary, open);
  if (permissionsLoading || !permissions.read)
    return (
      <TeamStateView
        loading={permissionsLoading}
        problem={permissionsLoading ? null : { kind: "noAccess" }}
      >
        {null}
      </TeamStateView>
    );
  const denied =
    overview.error?.kind === "noAccess" ||
    overview.error?.kind === "authRequired";
  return (
    <PageFrame titleKey="team.nav.home" variant="app" landmark={false}>
      <div
        ref={scroll}
        className="desk @container/overview min-h-0 flex-1 overflow-y-auto bg-background text-foreground"
      >
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-9 px-4 py-6 @xl/overview:px-6 @xl/overview:py-10 @4xl/overview:px-10">
          <Toolbar
            now={now}
            modules={modules}
            layout={layout}
            save={(next) => save(next ? JSON.stringify(next) : null)}
          />
          {!denied && data && (
            <WorkWeek now={now} data={data} modules={modules} />
          )}
          <TeamStateView
            rows={2}
            loading={overview.isLoading}
            problem={overview.error}
            onRetry={() => {
              void overview.refetch();
              if (boards.error) void boards.refetch();
            }}
          >
            {null}
          </TeamStateView>
          {!denied && (
            <>
              {ready && <RetryExtras source={source} />}
              <DashboardGrid layout={layout} blocks={blocks} />
              <OverviewPanel panel={panel} source={source} close={close} />
            </>
          )}
        </div>
      </div>
    </PageFrame>
  );
}
