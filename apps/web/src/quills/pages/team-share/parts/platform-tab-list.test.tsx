import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { PlatformTabList } from "./platform-tab-list";

describe("PlatformTabList", () => {
  it("exposes roving tabIndex and keyboard arrow/Home/End navigation", () => {
    const onSelect = vi.fn();
    const view = renderComponent(
      <PlatformTabList
        ariaLabel="Embed platforms"
        selectedId="html"
        onSelect={onSelect}
        items={[
          { id: "html", label: "HTML Script" },
          { id: "nextjs", label: "Next.js" },
          { id: "swift", label: "Swift" },
        ]}
      />,
    );
    const htmlTab = view.getByRole("tab", { name: "HTML Script" });
    const nextTab = view.getByRole("tab", { name: "Next.js" });
    expect(htmlTab).toHaveAttribute("aria-selected", "true");
    expect(htmlTab).toHaveAttribute("tabindex", "0");
    expect(nextTab).toHaveAttribute("tabindex", "-1");

    fireEvent.keyDown(htmlTab, { key: "ArrowRight" });
    expect(onSelect).toHaveBeenLastCalledWith("nextjs");

    fireEvent.keyDown(htmlTab, { key: "End" });
    expect(onSelect).toHaveBeenLastCalledWith("swift");

    fireEvent.keyDown(htmlTab, { key: "Home" });
    expect(onSelect).toHaveBeenLastCalledWith("html");
  });
});
