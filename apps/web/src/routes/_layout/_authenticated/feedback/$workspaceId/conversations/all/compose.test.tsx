import {
  createRootRoute,
  createRoute,
  createMemoryHistory,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { waitFor } from "@testing-library/react";
import { it, expect, vi, afterEach } from "vite-plus/test";
import { listConversationViewsFixture } from "@/quills/api/team/list-conversation-views.fixture";
import { listConversationsFixture } from "@/quills/api/team/list-conversations.fixture";
import { listPrincipalsFixture } from "@/quills/api/team/list-principals.fixture";
import { TeamRuntimeProvider } from "@/quills/team/runtime";
import { TeamConversationsPage } from "@/quills/pages/team-conversations/team-conversations-page";
import { renderComponent } from "@/quills/test/render";
import { mockApi } from "@/quills/test/mock-api";
import { Route } from "./index";

afterEach(() => {
  vi.restoreAllMocks();
});
it.each([true, false])(
  "waits for access before consuming a compose URL, update permission %s",
  async (allowed) => {
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    const api = mockApi();
    api.reply(listConversationViewsFixture.ok());
    api.reply(listConversationsFixture.ok());
    api.reply(listPrincipalsFixture.ok());
    const path = "/feedback/ws/conversations/all";
    const history = createMemoryHistory({
      initialEntries: [
        path + "?compose&subject=Status&body=Hello%20there&status=open",
      ],
    });
    const root = createRootRoute();
    const child = createRoute({
      getParentRoute: () => root,
      path,
      validateSearch: Route.options.validateSearch,
      component: Inbox,
    });
    function Inbox() {
      return (
        <TeamConversationsPage
          workspaceId="ws"
          params={{ view: "all" }}
          search={child.useSearch()}
        />
      );
    }
    const router = createRouter({
      routeTree: root.addChildren([child]),
      history,
    });
    await router.load();
    const page = (loading: boolean) => (
      <TeamRuntimeProvider
        value={{
          workspaceId: "ws",
          viewer: { kind: "user", id: "u1" },
          permissionsLoading: loading,
          permissions: {
            read: true,
            create: true,
            update: !loading && allowed,
            delete: false,
            manageSettings: false,
          },
        }}
      >
        <RouterProvider router={router} />
      </TeamRuntimeProvider>
    );
    const view = renderComponent(page(true));
    expect(history.location.href).toContain("compose");
    expect(view.queryByLabelText("Subject")).not.toBeInTheDocument();
    view.rerender(page(false));
    await waitFor(() =>
      expect(history.location.href).not.toMatch(/compose|subject|body/),
    );
    expect(history.location.href).toContain("status=open");
    expect(history.length).toBe(1);
    if (allowed) {
      expect(await view.findByLabelText("Subject")).toHaveValue("Status");
      expect(view.getByLabelText("Write a message…")).toHaveValue(
        "Hello there",
      );
      expect(view.getByLabelText("Write a message…")).toHaveFocus();
    } else {
      expect(view.queryByLabelText("Subject")).not.toBeInTheDocument();
      expect(history.location.href).not.toContain("new=");
    }
    expect(api.calls("startQuillsAgentConversation")).toHaveLength(0);
  },
);
