import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { HcArticleContentField } from "./hc-article-content-field";

describe("HcArticleContentField", () => {
  it("edits markdown content and toggles preview mode", () => {
    const onChange = vi.fn();
    const onTogglePreview = vi.fn();
    const view = renderComponent(
      <HcArticleContentField
        content="Hello world"
        preview={false}
        onTogglePreview={onTogglePreview}
        onChange={onChange}
      />,
    );
    fireEvent.change(view.getByLabelText(/Markdown content/i), {
      target: { value: "# Heading" },
    });
    expect(onChange).toHaveBeenCalledWith("# Heading");
    fireEvent.click(view.getByRole("button", { name: /Preview/i }));
    expect(onTogglePreview).toHaveBeenCalledTimes(1);
  });

  it("renders markdown preview when preview is enabled", () => {
    const view = renderComponent(
      <HcArticleContentField
        content="Preview body text"
        preview
        onTogglePreview={vi.fn()}
        onChange={vi.fn()}
      />,
    );
    expect(view.getByText("Preview body text")).toBeInTheDocument();
    expect(view.getByRole("button", { name: /Write/i })).toBeInTheDocument();
  });
});
