import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { QuickSetupPanel } from "./quick-setup-panel";

describe("QuickSetupPanel", () => {
  it("propagates field changes and invokes onSubmit", () => {
    const onWebsiteChange = vi.fn();
    const onDescChange = vi.fn();
    const onSubmit = vi.fn();
    const view = renderComponent(
      <QuickSetupPanel
        websiteUrl=""
        productDescription=""
        running={false}
        onWebsiteChange={onWebsiteChange}
        onDescChange={onDescChange}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.change(view.getByLabelText("App website URL"), {
      target: { value: "https://app.example.com" },
    });
    fireEvent.change(view.getByLabelText("Product description"), {
      target: { value: "Fast workflow tool" },
    });
    fireEvent.click(view.getByRole("button", { name: "Apply defaults" }));

    expect(onWebsiteChange).toHaveBeenCalledWith("https://app.example.com");
    expect(onDescChange).toHaveBeenCalledWith("Fast workflow tool");
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});
