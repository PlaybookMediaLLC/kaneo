import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { ArticleBodyEditor } from "./article-body-editor";

describe("ArticleBodyEditor", () => {
  it("switches between Rich text and Markdown source mode and emits changes", () => {
    const onChange = vi.fn();
    const view = renderComponent(
      <ArticleBodyEditor
        workspaceId="workspace_test_1"
        defaultLocale="en"
        value="## Steps"
        readOnly={false}
        linkableArticles={[]}
        onChange={onChange}
      />,
    );
    fireEvent.click(view.getByRole("button", { name: /markdown/i }));
    const textarea = view.getByLabelText(/article body/i);
    fireEvent.change(textarea, { target: { value: "## Updated steps" } });
    expect(onChange).toHaveBeenCalledWith("## Updated steps");
  });
});
