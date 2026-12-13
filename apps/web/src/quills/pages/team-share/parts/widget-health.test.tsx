import { fireEvent, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { WidgetHealth } from "./widget-health";

afterEach(() => vi.unstubAllGlobals());

describe("WidgetHealth", () => {
  it("renders live readiness checks and runs quick setup", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          widgetEnabled: false,
          hasSecret: false,
          autoRegisterTraits: false,
          allowedOriginsCount: 0,
          boardsCount: 0,
          aiAgentEnabled: false,
          publishedArticlesCount: 0,
          assistantDocumentsCount: 0,
          webSourcesCount: 0,
          userAttributesCount: 0,
          checks: [
            {
              id: "widget_enabled",
              status: "fail",
              message: "Widget is currently turned off",
            },
          ],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          widgetEnabled: true,
          secretReady: true,
          boardsCreated: ["feature-requests", "bug-reports"],
          defaultBoard: "feature-requests",
          allowedOrigins: ["https://app.example.com"],
          aiAgentEnabled: true,
          autoRegisterTraits: true,
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          widgetEnabled: true,
          hasSecret: true,
          autoRegisterTraits: true,
          allowedOriginsCount: 1,
          boardsCount: 2,
          aiAgentEnabled: true,
          publishedArticlesCount: 0,
          assistantDocumentsCount: 0,
          webSourcesCount: 0,
          userAttributesCount: 0,
          checks: [
            {
              id: "widget_enabled",
              status: "pass",
              message: "Widget is enabled",
            },
          ],
        }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const view = renderComponent(
      <WidgetHealth
        workspaceId="ws_1"
        apiBase="https://albus.test/api"
        canManage={true}
      />,
    );

    await waitFor(() =>
      expect(
        view.getByText("Widget is currently turned off"),
      ).toBeInTheDocument(),
    );

    fireEvent.click(view.getByRole("button", { name: "Quick setup" }));
    fireEvent.change(view.getByLabelText("App website URL"), {
      target: { value: "https://app.example.com" },
    });
    fireEvent.click(view.getByRole("button", { name: "Apply defaults" }));

    await waitFor(() =>
      expect(view.getByText("Widget is enabled")).toBeInTheDocument(),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "https://albus.test/api/quills/ws_1/settings/widget/quick-setup",
      expect.objectContaining({
        method: "POST",
        credentials: "include",
      }),
    );
  });
});
