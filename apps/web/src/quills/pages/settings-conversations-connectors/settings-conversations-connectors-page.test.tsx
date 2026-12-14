import { fireEvent, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { createConnectorFixture } from "../../api/team/create-connector.fixture";
import { deleteConnectorFixture } from "../../api/team/delete-connector.fixture";
import { getConnectorFixture } from "../../api/team/get-connector.fixture";
import { listConnectorsFixture } from "../../api/team/list-connectors.fixture";
import { refreshConnectorFixture } from "../../api/team/refresh-connector.fixture";
import { describePageContract } from "../../test/contracts";
import { mockApi } from "../../test/mock-api";
import { renderPage } from "../../test/render";
import type { ConnectorSummaryItem } from "./connector.type";
import { meta } from "./meta";
import { SettingsConversationsConnectorsPage } from "./settings-conversations-connectors-page";

const linearSummary: ConnectorSummaryItem = {
  id: "conn_1",
  name: "Linear",
  slug: "linear",
  url: "https://mcp.linear.app/mcp",
  authMode: "none",
  status: "connected",
  toolCount: 1,
  lastError: null,
  updatedAt: null,
};

const linearDetail = getConnectorFixture.ok({
  ...linearSummary,
  enabled: true,
  assignments: { agent: false, copilot: true },
  toolPolicies: {
    groupDefaults: { read: "always", write: "approval" },
    tools: [],
  },
  tools: [
    {
      name: "list_issues",
      title: "List issues",
      description: "Fetch Linear issues",
      group: "read",
      destructive: false,
      policy: "always",
    },
  ],
});

let api: ReturnType<typeof mockApi>;

function replyReady() {
  api = mockApi();
  api.reply(listConnectorsFixture.ok({ items: [linearSummary] }));
  api.reply(linearDetail);
}

describe("SettingsConversationsConnectorsPage", () => {
  describePageContract(meta, SettingsConversationsConnectorsPage, {
    loading: { prepare: () => mockApi().defer(() => undefined) },
    failed: { prepare: () => mockApi().fail() },
    empty: {
      prepare: () => mockApi().reply(listConnectorsFixture.ok({ items: [] })),
      assert: async (view) => {
        expect(await view.findByText("No MCP connectors")).toBeInTheDocument();
      },
    },
    ready: {
      prepare: replyReady,
      assert: async (view) => {
        expect(await view.findByText("Linear")).toBeInTheDocument();
        expect(await view.findByText("List issues")).toBeInTheDocument();
      },
    },
    done: {
      prepare: () => {
        replyReady();
        api.reply(refreshConnectorFixture.ok(linearDetail));
        api.reply(listConnectorsFixture.ok({ items: [linearSummary] }));
        api.reply(linearDetail);
      },
      act: async (view) => {
        fireEvent.click(
          await view.findByRole("button", { name: "Refresh tools" }),
        );
      },
      assert: async () => {
        await waitFor(() =>
          expect(api.calls("refreshQuillsConnector")).toHaveLength(1),
        );
      },
    },
  });

  it("adds a connector from the dialog and deletes a connector after confirmation", async () => {
    const githubDetail = getConnectorFixture.ok({
      ...linearDetail,
      id: "conn_2",
      name: "GitHub",
    });
    replyReady();
    api.reply(createConnectorFixture.ok({ id: "conn_2", name: "GitHub" }));
    api.reply(listConnectorsFixture.ok({ items: [linearSummary] }));
    api.reply(linearDetail);
    api.reply(githubDetail);
    api.reply(deleteConnectorFixture.ok({ id: "conn_1" }));
    api.reply(listConnectorsFixture.ok({ items: [] }));
    api.reply(githubDetail);

    const view = renderPage(SettingsConversationsConnectorsPage, meta);
    fireEvent.click(await view.findByRole("button", { name: "Add connector" }));

    const dialog = await view.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Connector name"), {
      target: { value: "GitHub" },
    });
    fireEvent.change(within(dialog).getByLabelText("Server URL (HTTPS)"), {
      target: { value: "https://mcp.github.com/mcp" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(api.calls("createQuillsConnector")).toHaveLength(1),
    );

    fireEvent.click(view.getByRole("button", { name: "Actions" }));
    fireEvent.click(await view.findByRole("menuitem", { name: "Delete" }));
    const confirm = await view.findByRole("alertdialog");
    fireEvent.click(within(confirm).getByRole("button", { name: "Delete" }));
    await waitFor(() =>
      expect(api.calls("deleteQuillsConnector")).toHaveLength(1),
    );
  });

  it("hides add button when viewer lacks manageSettings permission", async () => {
    replyReady();
    const view = renderPage(SettingsConversationsConnectorsPage, meta, {
      permissions: { manageSettings: false },
    });
    expect(await view.findByText("Linear")).toBeInTheDocument();
    expect(view.queryByRole("button", { name: "Add connector" })).toBeNull();
  });
});
