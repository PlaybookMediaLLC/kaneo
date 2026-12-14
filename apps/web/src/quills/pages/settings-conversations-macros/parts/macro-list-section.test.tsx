import { describe, expect, it, vi } from "vite-plus/test";
import { createMacroFixture } from "../../../api/team/create-macro.fixture";
import { renderComponent } from "../../../test/render";
import { MacroListSection } from "./macro-list-section";

describe("MacroListSection", () => {
  it("renders empty states for unfiltered and filtered views", () => {
    const emptyView = renderComponent(
      <MacroListSection
        macros={[]}
        isFiltered={false}
        canManage
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );
    expect(emptyView.getByText("No macros yet")).toBeVisible();
    emptyView.unmount();

    const filteredView = renderComponent(
      <MacroListSection
        macros={[]}
        isFiltered
        canManage
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );
    expect(filteredView.getByText("No matching macros")).toBeVisible();
  });

  it("renders provided macro rows", () => {
    const macro = createMacroFixture.ok({ name: "Billing help" });
    const view = renderComponent(
      <MacroListSection
        macros={[macro]}
        isFiltered={false}
        canManage
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );
    expect(view.getByText("Billing help")).toBeVisible();
  });
});
