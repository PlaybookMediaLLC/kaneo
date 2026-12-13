import { brandText } from "@kaneo/branding";
import { fireEvent, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { WidgetEmbed } from "./widget-embed";

afterEach(() => vi.unstubAllGlobals());

describe("WidgetEmbed", () => {
  it("shows the SDK URL of this instance and copies all steps", async () => {
    const writeText = vi.fn(async () => undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    const view = renderComponent(
      <WidgetEmbed
        workspaceId="workspace_test_1"
        slug="acme"
        apiBase="https://kaneo.test/api"
        canMintCode={false}
      />,
    );
    expect(
      view.getByRole("figure", { name: "1. Load the widget" }),
    ).toHaveTextContent(
      "https://kaneo.test/api/quills-public/acme/widget/sdk.js",
    );
    expect(
      view.queryByRole("button", { name: "Create install code" }),
    ).toBeNull();
    fireEvent.click(view.getByRole("button", { name: "Copy all" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    const [[all]] = writeText.mock.calls as unknown as [[string]];
    expect(all).toContain('Quills("init"');
    expect(all).toContain("ssoToken");
  });

  it("supports accessible tablist keyboard navigation across platforms", () => {
    const view = renderComponent(
      <WidgetEmbed
        workspaceId="workspace_test_1"
        slug="acme"
        apiBase="https://kaneo.test/api"
        canMintCode={false}
      />,
    );
    const htmlTab = view.getByRole("tab", { name: /HTML/i });
    const nextTab = view.getByRole("tab", { name: "Next.js" });
    expect(htmlTab).toHaveAttribute("aria-selected", "true");
    expect(htmlTab).toHaveAttribute("tabindex", "0");
    expect(nextTab).toHaveAttribute("aria-selected", "false");
    expect(nextTab).toHaveAttribute("tabindex", "-1");
    expect(view.getByRole("tabpanel")).toHaveAttribute(
      "aria-labelledby",
      "widget-platform-tab-html",
    );

    fireEvent.keyDown(htmlTab, { key: "ArrowRight" });
    expect(nextTab).toHaveAttribute("aria-selected", "true");
    expect(nextTab).toHaveAttribute("tabindex", "0");
    expect(view.getByRole("tabpanel")).toHaveAttribute(
      "aria-labelledby",
      "widget-platform-tab-nextjs",
    );
    expect(view.getByRole("tabpanel")).toHaveTextContent(
      brandText("@quills/widget/next/server"),
    );
  });
});
