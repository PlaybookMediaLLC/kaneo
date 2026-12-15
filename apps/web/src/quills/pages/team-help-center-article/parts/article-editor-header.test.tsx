import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { ArticleEditorHeader } from "./article-editor-header";

describe("ArticleEditorHeader", () => {
  it("shows save and publish actions for editors", () => {
    const editorView = renderComponent(
      <ArticleEditorHeader
        title="Reset password"
        status="draft"
        isNew={false}
        tab="content"
        dirty
        saving={false}
        updatedAt="2026-01-01T00:00:00.000Z"
        canEdit
        publicUrl={null}
        onBack={vi.fn()}
        onTabChange={vi.fn()}
        onSaveDraft={vi.fn()}
        onTogglePublish={vi.fn()}
      />,
    );
    expect(
      editorView.getByRole("button", { name: /save draft/i }),
    ).toBeInTheDocument();
    expect(
      editorView.getByRole("button", { name: /publish/i }),
    ).toBeInTheDocument();
  });

  it("hides save and publish actions for viewers and keeps public link", () => {
    const viewerView = renderComponent(
      <ArticleEditorHeader
        title="Reset password"
        status="published"
        isNew={false}
        tab="content"
        dirty={false}
        saving={false}
        updatedAt="2026-01-01T00:00:00.000Z"
        canEdit={false}
        publicUrl="https://help.acme.test/hc/en/articles/1-reset"
        onBack={vi.fn()}
        onTabChange={vi.fn()}
        onSaveDraft={vi.fn()}
        onTogglePublish={vi.fn()}
      />,
    );
    expect(
      viewerView.queryByRole("button", { name: /save draft/i }),
    ).not.toBeInTheDocument();
    expect(
      viewerView.getByRole("link", { name: /view on help center/i }),
    ).toHaveAttribute("href", "https://help.acme.test/hc/en/articles/1-reset");
  });
});
