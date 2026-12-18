import { describe, expect, it, vi } from "vite-plus/test";
import { getPublicStatusPageFixture } from "../../../api/status/get-public-status-page.fixture";
import { press } from "../../../test/actions";
import { renderComponent } from "../../../test/render";
import { StatusContent } from "./status-content";

describe("StatusContent", () => {
  it("renders the status heading, grouped components, uptime bars, and subscribe trigger", () => {
    const view = renderComponent(
      <StatusContent
        workspaceId="workspace_test_1"
        page={getPublicStatusPageFixture.ok({
          groups: [
            {
              id: "grp_1",
              name: "Core Platform",
              collapsed: false,
              components: [
                {
                  id: "comp_1",
                  name: "API",
                  description: null,
                  status: "operational",
                  showUptime: true,
                },
              ],
            },
          ],
        })}
        uptime={{
          series: [
            {
              componentId: "comp_1",
              days: [
                {
                  date: "2026-12-14",
                  worstStatus: "operational",
                  uptimePct: 99.9,
                },
              ],
            },
          ],
        }}
        incidents={[]}
        hasMore={false}
        loadingMore={false}
        onLoadMore={() => undefined}
      />,
    );
    expect(
      view.getByRole("heading", { name: "All systems operational" }),
    ).toBeInTheDocument();
    expect(view.getByText("Core Platform")).toBeInTheDocument();
    expect(view.getByText("99.90% uptime")).toBeInTheDocument();
    expect(
      view.getByRole("button", { name: /Subscribe to updates/i }),
    ).toBeInTheDocument();
  });

  it("shows and runs the history control", () => {
    const onLoadMore = vi.fn();
    renderComponent(
      <StatusContent
        workspaceId="workspace_test_1"
        page={getPublicStatusPageFixture.ok()}
        uptime={undefined}
        incidents={[]}
        hasMore
        loadingMore={false}
        onLoadMore={onLoadMore}
      />,
    );
    press(/load more history/i);
    expect(onLoadMore).toHaveBeenCalledOnce();
  });
});
