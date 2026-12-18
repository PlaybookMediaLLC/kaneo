import { fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { getConversationFixture } from "../../api/team/get-conversation.fixture";
import { listConversationViewsFixture } from "../../api/team/list-conversation-views.fixture";
import { listConversationsFixture } from "../../api/team/list-conversations.fixture";
import { listPrincipalsFixture } from "../../api/team/list-principals.fixture";
import { press } from "../../test/actions";
import { describePageContract } from "../../test/contracts";
import { mockApi } from "../../test/mock-api";
import { renderPage } from "../../test/render";
import { ShortcutListener } from "../../ui/upstream";
import type { Conversation } from "./conversation-list";
import { meta } from "./meta";
import {
  TeamConversationsPage,
  type TeamConversationsPageProps,
} from "./team-conversations-page";

const row = (values: Partial<Conversation>): Conversation => ({
  ...getConversationFixture.ok(),
  ...values,
});
const rows = [
  row({
    id: "conversation_test_1",
    subject: "Export fails",
    visitorName: "Grace",
    assignedAgentPrincipalId: "principal_test_2",
  }),
  row({ id: "conversation_test_2", subject: "Invoice copy" }),
];
const saved = {
  id: "view_test_1",
  name: "Waiting billing",
  filters: { rules: [{ field: "waiting", value: true }] },
  sort: null,
  isShared: true,
  isPinned: true,
  createdByPrincipalId: null,
};
const people = listPrincipalsFixture.ok({
  items: [
    {
      id: "principal_test_2",
      userId: "user_test_2",
      name: "Ada",
      avatarUrl: null,
      role: "member",
      createdAt: "2026-01-01T00:00:00.000Z",
    },
  ],
});
// The router renders the page with its view; the keys need the shortcut listener.
const inView = (view: string) =>
  function InView(props: TeamConversationsPageProps) {
    return (
      <>
        <ShortcutListener />
        <TeamConversationsPage {...props} params={{ ...props.params, view }} />
      </>
    );
  };
const query = (api: ReturnType<typeof mockApi>, index = 0) =>
  Object.fromEntries(
    new URL(api.calls("listQuillsConversations")[index]!.url).searchParams,
  );
const ready = () => {
  const api = mockApi();
  api.reply(listConversationViewsFixture.ok());
  api.reply(listConversationsFixture.ok());
  api.reply(listPrincipalsFixture.ok());
  return api;
};

describe("TeamConversationsPage", () => {
  describePageContract(meta, TeamConversationsPage, {
    loading: {
      prepare: () => {
        const api = mockApi();
        for (let index = 0; index < 3; index += 1) api.defer(() => undefined);
      },
    },
    failed: {
      prepare: () => {
        const api = mockApi();
        for (let index = 0; index < 3; index += 1) api.fail();
      },
    },
    ready: {
      prepare: () => {
        ready();
      },
    },
    done: {
      prepare: () => {
        ready();
      },
    },
  });

  describe("behavior", () => {
    it("lists my open conversations, newest first, and opens the highlighted one by key", async () => {
      const api = mockApi();
      api.reply(listConversationViewsFixture.ok());
      api.reply(listConversationsFixture.ok({ items: rows }));
      api.reply(people);
      const view = renderPage(inView("mine"), meta, {
        search: { status: "open", q: "export" },
      });
      expect(
        await view.findByRole("heading", { level: 1, name: "Mine" }),
      ).toBeInTheDocument();
      expect(await view.findByText("Export fails")).toBeInTheDocument();
      expect(view.getByText("Assigned to Ada")).toBeInTheDocument();
      expect(view.getByText("Select a conversation")).toBeInTheDocument();
      expect(query(api)).toEqual({
        assignee: "mine",
        status: "open",
        sort: "recent",
        limit: "50",
        search: "export",
      });
      fireEvent.keyDown(document.body, { key: "j" });
      fireEvent.keyDown(document.body, { key: "j" });
      fireEvent.keyDown(document.body, { key: "Enter" });
      await waitFor(() =>
        expect(view.router.state.location.href).toBe(
          "/feedback/workspace_test_1/conversations/conversation_test_2?view=mine&status=open&q=export",
        ),
      );
    });

    it("shows live list commands even before a conversation is selected", async () => {
      ready();
      const ui = renderPage(inView("all"), meta);
      await ui.findByRole("button", { name: "Filters" });
      fireEvent.keyDown(document.body, {
        key: "?",
        code: "Slash",
        shiftKey: true,
      });
      const input = await ui.findByLabelText("Search shortcuts");
      await waitFor(() => expect(input).toHaveFocus());
      expect(ui.getByText("Focus inbox search")).toBeVisible();
      expect(ui.getByText("Open filters")).toBeVisible();
      expect(ui.queryByText("Open conversation")).toBeNull();
    });

    it("lists Enter and both range controls after moving to a row", async () => {
      const api = mockApi();
      api.reply(listConversationViewsFixture.ok());
      api.reply(listConversationsFixture.ok({ items: rows }));
      api.reply(people);
      const view = renderPage(inView("mine"), meta);
      await view.findByText("Export fails");
      fireEvent.keyDown(document.body, { key: "j" });
      fireEvent.keyDown(document.body, {
        key: "?",
        code: "Slash",
        shiftKey: true,
      });
      const dialog = await view.findByRole("dialog");
      expect(dialog).toHaveTextContent("Open conversation");
      expect(dialog).toHaveTextContent("Extend selection upward");
      expect(dialog).toHaveTextContent("Extend selection downward");
    });

    it("offers Save as view only with the create permission", async () => {
      for (const create of [true, false]) {
        ready();
        const view = renderPage(inView("mine"), meta, {
          search: { status: "open" },
          permissions: { create },
        });
        await view.findByRole("heading", { level: 1, name: "Mine" });
        press("Filters");
        await view.findByRole("menuitemradio", { name: "Open" });
        expect(
          view.queryByRole("menuitem", { name: "Save as view…" }) !== null,
        ).toBe(create);
        view.unmount();
      }
    });

    it("lets a saved view creator outside the first roster page change sharing", async () => {
      const api = mockApi();
      const actor = {
        userId: "user_test_1",
        workspaceId: "workspace_test_1",
        principalId: "principal_me",
      };
      const own = { ...saved, createdByPrincipalId: actor.principalId };
      api.reply(listConversationViewsFixture.ok({ items: [own] }));
      api.reply({ ...people, nextOffset: 100 });
      for (let i = 0; i < 2; i++) {
        api.defer(({ resolve }) => {
          const request = api.calls().at(-1)!;
          resolve(
            api.calls("getQuillsWorkspaceContext").includes(request)
              ? { actor }
              : listConversationsFixture.ok(),
          );
        });
      }
      const view = renderPage(inView("all"), meta, {
        search: { savedView: own.id },
      });
      fireEvent.click(
        await view.findByRole("button", {
          name: "Actions for Waiting billing",
        }),
      );
      fireEvent.click(
        await view.findByRole("menuitem", { name: "Rename view" }),
      );
      const sharing = await view.findByRole("checkbox", {
        name: "Share with the workspace",
      });
      expect(sharing).toBeChecked();
      fireEvent.click(sharing);
      const updated = { ...own, isShared: false };
      api.reply(updated);
      api.reply(listConversationViewsFixture.ok({ items: [updated] }));
      press("Save view");
      await waitFor(() =>
        expect(api.calls("updateQuillsConversationView")).toHaveLength(1),
      );
      expect(
        await api.calls("updateQuillsConversationView")[0]!.json(),
      ).toEqual({
        name: own.name,
        isShared: false,
      });
      expect(api.calls("listQuillsPrincipals")).toHaveLength(1);
      expect(api.calls("getQuillsWorkspaceContext")).toHaveLength(1);
    });

    it("waits for a saved view in the address before it loads the list", async () => {
      const api = mockApi();
      api.reply(listConversationViewsFixture.ok({ items: [saved] }));
      api.reply(people);
      api.reply(listConversationsFixture.ok());
      const view = renderPage(inView("mine"), meta, {
        search: { savedView: "view_test_1" },
      });
      expect(
        await view.findByRole("heading", { level: 1, name: "Waiting billing" }),
      ).toBeInTheDocument();
      await waitFor(() =>
        expect(api.calls("listQuillsConversations")).toHaveLength(1),
      );
      expect(query(api)).toEqual({
        assignee: "mine",
        waitingOnly: "true",
        sort: "recent",
        limit: "50",
      });
    });

    it("opens the first conversation of the queue for the Queue pill", async () => {
      const api = mockApi();
      api.reply(listConversationViewsFixture.ok());
      api.reply(listConversationsFixture.ok({ items: rows }));
      api.reply(people);
      const view = renderPage(inView("queue"), meta, {
        search: { status: "open", next: true },
      });
      await waitFor(() =>
        expect(view.router.state.location.href).toBe(
          "/feedback/workspace_test_1/conversations/conversation_test_1?view=queue&status=open",
        ),
      );
      expect(query(api)).toMatchObject({
        sort: "waiting",
        waitingOnly: "true",
      });
    });

    it("consumes compose params with history replacement and never sends on navigation", async () => {
      const api = ready();
      const view = renderPage(inView("all"), meta, {
        search: {
          compose: true,
          subject: "Status",
          body: "<strong>Update</strong>",
        },
      });
      expect(await view.findByLabelText("Subject")).toHaveValue("Status");
      expect(view.getByLabelText("Write a message…")).toHaveValue("Update");
      await waitFor(() =>
        expect(view.router.latestLocation.search).toMatchObject({ new: true }),
      );
      expect(view.router.latestLocation.href).not.toMatch(
        /compose|body|subject/,
      );
      expect(api.calls("startQuillsAgentConversation")).toHaveLength(0);
    });
    it("shows a new message in the main pane", async () => {
      ready();
      const view = renderPage(inView("all"), meta, { search: { new: true } });
      expect(
        await view.findByRole("heading", { level: 2, name: "New message" }),
      ).toBeInTheDocument();
      expect(view.queryByText("Select a conversation")).not.toBeInTheDocument();
    });
  });
});
