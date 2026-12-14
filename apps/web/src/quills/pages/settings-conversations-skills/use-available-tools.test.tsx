import { waitFor } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { getConnectorFixture } from "../../api/team/get-connector.fixture";
import { listAssistantToolsFixture } from "../../api/team/list-assistant-tools.fixture";
import { listConnectorsFixture } from "../../api/team/list-connectors.fixture";
import type { Viewer } from "../../core/types";
import { mockApi } from "../../test/mock-api";
import { renderQuillsHook } from "../../test/render";
import { useAvailableTools } from "./use-available-tools";

const viewer: Viewer = { kind: "user", id: "user_test_1" };

describe("useAvailableTools", () => {
  it("filters builtin write tools and enabled connected connector write tools", async () => {
    const api = mockApi();
    api.reply(
      listAssistantToolsFixture.ok({
        items: [
          {
            name: "read_order",
            description: "Read order details",
            kind: "read",
            requires: "read",
          },
          {
            name: "issue_refund",
            description: "Issue a billing refund",
            kind: "write",
            requires: "update",
          },
        ],
      }),
    );
    api.reply(
      listConnectorsFixture.ok({
        items: [
          {
            id: "conn_1",
            name: "Linear",
            slug: "linear",
            url: "https://mcp.linear.app/mcp",
            authMode: "oauth",
            status: "connected",
            toolCount: 3,
            lastError: null,
            updatedAt: null,
          },
          {
            id: "conn_2",
            name: "Offline",
            slug: "offline",
            url: "https://mcp.offline.test/mcp",
            authMode: "none",
            status: "error",
            toolCount: 2,
            lastError: "Timeout",
            updatedAt: null,
          },
        ],
      }),
    );
    api.reply(
      getConnectorFixture.ok({
        id: "conn_1",
        name: "Linear",
        slug: "linear",
        enabled: true,
        tools: [
          {
            name: "list_issues",
            title: "List issues",
            description: "Fetch issues",
            group: "read",
            destructive: false,
            policy: "always",
          },
          {
            name: "create_issue",
            title: "Create issue",
            description: "Create a Linear issue",
            group: "write",
            destructive: false,
            policy: "approval",
          },
          {
            name: "delete_issue",
            title: "Delete issue",
            description: "Delete a Linear issue",
            group: "write",
            destructive: true,
            policy: "never",
          },
          {
            name: "tool.with.special/chars.and.very.long.identifier.that.exceeds.limit",
            title: null,
            description: null,
            group: "write",
            destructive: false,
            policy: "always",
          },
        ],
      }),
    );

    const view = renderQuillsHook(
      ({ workspaceId }: { workspaceId: string }) =>
        useAvailableTools(workspaceId, viewer),
      { initialProps: { workspaceId: "ws_1" } },
    );

    await waitFor(() => {
      expect(view.result.current.builtinTools).toHaveLength(1);
      expect(view.result.current.connectorTools).toHaveLength(2);
    });

    expect(view.result.current.builtinTools[0]).toEqual({
      name: "issue_refund",
      label: "issue_refund",
      description: "Issue a billing refund",
      group: "builtin",
    });
    expect(view.result.current.connectorTools[0]).toEqual({
      name: "connector_linear__create_issue",
      label: "Create issue",
      description: "Create a Linear issue",
      group: "connector",
      connectorName: "Linear",
    });
    expect(view.result.current.connectorTools[1]?.name).toMatch(
      /^connector_linear__.*_[0-9a-f]{8}$/,
    );
    expect(
      view.result.current.connectorTools[1]?.name.length,
    ).toBeLessThanOrEqual(64);
    expect(view.result.current.connectorTools[1]?.description).toBe("Linear");
    expect(api.calls("getQuillsConnector")).toHaveLength(1);
  });

  it("ignores disabled connectors when collecting connector tools", async () => {
    const api = mockApi();
    api.reply(listAssistantToolsFixture.ok({ items: [] }));
    api.reply(
      listConnectorsFixture.ok({
        items: [
          {
            id: "conn_disabled",
            name: "Paused",
            slug: "paused",
            url: "https://mcp.paused.test/mcp",
            authMode: "none",
            status: "connected",
            toolCount: 1,
            lastError: null,
            updatedAt: null,
          },
        ],
      }),
    );
    api.reply(
      getConnectorFixture.ok({
        id: "conn_disabled",
        name: "Paused",
        slug: "paused",
        enabled: false,
        tools: [
          {
            name: "write_item",
            title: "Write item",
            description: "Writes an item",
            group: "write",
            destructive: false,
            policy: "always",
          },
        ],
      }),
    );

    const view = renderQuillsHook(
      ({ workspaceId }: { workspaceId: string }) =>
        useAvailableTools(workspaceId, viewer),
      { initialProps: { workspaceId: "ws_1" } },
    );

    await waitFor(() => expect(view.result.current.isLoading).toBe(false));
    await waitFor(() =>
      expect(api.calls("getQuillsConnector")).toHaveLength(1),
    );
    expect(view.result.current.connectorTools).toEqual([]);
  });

  it("skips tool and connector detail fetches while disabled", () => {
    const api = mockApi();
    const view = renderQuillsHook(
      ({ workspaceId, enabled }: { workspaceId: string; enabled: boolean }) =>
        useAvailableTools(workspaceId, viewer, enabled),
      { initialProps: { workspaceId: "ws_1", enabled: false } },
    );

    expect(view.result.current.isLoading).toBe(false);
    expect(view.result.current.builtinTools).toEqual([]);
    expect(view.result.current.connectorTools).toEqual([]);
    expect(api.calls("listQuillsAssistantTools")).toHaveLength(0);
    expect(api.calls("listQuillsConnectors")).toHaveLength(0);
    expect(api.calls("getQuillsConnector")).toHaveLength(0);
  });
});
