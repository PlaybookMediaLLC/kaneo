import { act, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { createConnectorFixture } from "../../api/team/create-connector.fixture";
import { deleteConnectorFixture } from "../../api/team/delete-connector.fixture";
import { getConnectorFixture } from "../../api/team/get-connector.fixture";
import { listConnectorsFixture } from "../../api/team/list-connectors.fixture";
import { refreshConnectorFixture } from "../../api/team/refresh-connector.fixture";
import { startConnectorOAuthFixture } from "../../api/team/start-connector-oauth.fixture";
import { updateConnectorFixture } from "../../api/team/update-connector.fixture";
import type { Viewer } from "../../core/types";
import { mockApi } from "../../test/mock-api";
import { renderQuillsHook } from "../../test/render";
import { toast } from "../../ui/upstream";
import type { ConnectorSummaryItem } from "./connector.type";
import { useConnectorsPage } from "./use-connectors-page";

const viewer: Viewer = { kind: "user", id: "user_test_1" };

const linearSummary: ConnectorSummaryItem = {
  id: "conn_1",
  name: "Linear",
  slug: "linear",
  url: "https://mcp.linear.app/mcp",
  authMode: "oauth",
  status: "connected",
  toolCount: 2,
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
  tools: [],
});

describe("useConnectorsPage", () => {
  it("loads connectors, creates, refreshes, updates policies, and deletes a connector", async () => {
    const api = mockApi();
    const success = vi.spyOn(toast, "success");
    api.reply(listConnectorsFixture.ok({ items: [linearSummary] }));
    api.reply(linearDetail);
    api.reply(createConnectorFixture.ok({ id: "conn_2", name: "GitHub" }));
    api.reply(listConnectorsFixture.ok({ items: [linearSummary] }));
    api.reply(
      getConnectorFixture.ok({
        ...linearDetail,
        id: "conn_2",
        name: "GitHub",
      }),
    );
    api.reply(refreshConnectorFixture.ok(linearDetail));
    api.reply(listConnectorsFixture.ok({ items: [linearSummary] }));
    api.reply(linearDetail);
    api.reply(updateConnectorFixture.ok(linearDetail));
    api.reply(listConnectorsFixture.ok({ items: [linearSummary] }));
    api.reply(linearDetail);
    api.reply(deleteConnectorFixture.ok({ id: "conn_1" }));
    api.reply(listConnectorsFixture.ok({ items: [] }));
    api.reply(linearDetail);

    const view = renderQuillsHook(
      ({ workspaceId }: { workspaceId: string }) =>
        useConnectorsPage(workspaceId, viewer),
      { initialProps: { workspaceId: "ws_1" } },
    );

    await waitFor(() =>
      expect(view.result.current.detailQuery.isSuccess).toBe(true),
    );
    expect(view.result.current.activeId).toBe("conn_1");

    act(() => view.result.current.openCreate());
    await act(async () => {
      const problem = await view.result.current.handleSave({
        name: "GitHub",
        url: "https://mcp.github.com/mcp",
        authMode: "bearer",
        bearerToken: "secret-token",
        clearBearerToken: false,
        enabled: true,
        assignments: { agent: false, copilot: true },
      });
      expect(problem).toBeUndefined();
    });
    expect(api.calls("createQuillsConnector")).toHaveLength(1);
    expect(success).toHaveBeenCalledWith("Connector added.");

    await act(async () => {
      await view.result.current.handleRefresh("conn_1");
    });
    expect(api.calls("refreshQuillsConnector")).toHaveLength(1);

    await act(async () => {
      await view.result.current.handleSavePolicies({
        groupDefaults: { read: "always", write: "never" },
        tools: [],
      });
    });
    expect(api.calls("updateQuillsConnector")).toHaveLength(1);

    act(() => view.result.current.setToDelete(linearSummary));
    await act(async () => {
      await view.result.current.handleDelete();
    });
    expect(api.calls("deleteQuillsConnector")).toHaveLength(1);
    expect(view.result.current.toDelete).toBeNull();
  });

  it("starts OAuth authorization and surfaces save errors as PortalProblem", async () => {
    const api = mockApi();
    const errorToast = vi.spyOn(toast, "error");
    api.reply(listConnectorsFixture.ok({ items: [linearSummary] }));
    api.reply(linearDetail);
    api.reply(
      startConnectorOAuthFixture.ok({
        authorizationUrl: "https://auth.linear.app/authorize",
      }),
    );
    api.reply(listConnectorsFixture.ok({ items: [linearSummary] }));
    api.reply(linearDetail);
    api.reply({ message: "Duplicate URL" }, 409);

    const assign = vi.fn();
    const originalLocation = window.location;
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...originalLocation, assign },
    });

    try {
      const view = renderQuillsHook(
        ({ workspaceId }: { workspaceId: string }) =>
          useConnectorsPage(workspaceId, viewer),
        { initialProps: { workspaceId: "ws_1" } },
      );

      await waitFor(() =>
        expect(view.result.current.detailQuery.isSuccess).toBe(true),
      );

      await act(async () => {
        await view.result.current.handleStartOAuth("conn_1");
      });
      expect(assign).toHaveBeenCalledWith("https://auth.linear.app/authorize");

      act(() => view.result.current.openCreate());
      await act(async () => {
        const problem = await view.result.current.handleSave({
          name: "Duplicate",
          url: "https://mcp.linear.app/mcp",
          authMode: "none",
          bearerToken: "",
          clearBearerToken: false,
          enabled: true,
          assignments: { agent: false, copilot: true },
        });
        expect(problem).toMatchObject({ kind: "conflict" });
      });
      expect(errorToast).not.toHaveBeenCalled();
    } finally {
      Object.defineProperty(window, "location", {
        configurable: true,
        value: originalLocation,
      });
    }
  });
});
