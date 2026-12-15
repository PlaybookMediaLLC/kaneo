import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { HelpCenterCommandPalette } from "./help-center-command-palette";

describe("HelpCenterCommandPalette", () => {
  it("mounts closed until Cmd+K is pressed", () => {
    const view = renderComponent(
      <HelpCenterCommandPalette
        articles={[]}
        categories={[]}
        canCreate
        canManage
        onNewArticle={vi.fn()}
        onNewCategory={vi.fn()}
        onOpenArticle={vi.fn()}
        onSelectCategory={vi.fn()}
        onSelectTrash={vi.fn()}
        onSelectRedirects={vi.fn()}
      />,
    );
    expect(view.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
