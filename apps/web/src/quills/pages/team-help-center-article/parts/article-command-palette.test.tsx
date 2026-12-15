import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { ArticleCommandPalette } from "./article-command-palette";

describe("ArticleCommandPalette", () => {
  it("mounts closed until Cmd+K is pressed", () => {
    const view = renderComponent(
      <ArticleCommandPalette
        isNew={false}
        published={false}
        canEdit
        publicUrl={null}
        onSaveDraft={vi.fn()}
        onTogglePublish={vi.fn()}
        onSwitchTab={vi.fn()}
        onBack={vi.fn()}
      />,
    );
    expect(view.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
