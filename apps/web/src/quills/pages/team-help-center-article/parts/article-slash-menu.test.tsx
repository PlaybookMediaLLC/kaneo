import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { ArticleSlashMenu } from "./article-slash-menu";

describe("ArticleSlashMenu", () => {
  it("filters block commands and validates image URLs before insertion", () => {
    const onSelect = vi.fn();
    const onInsertImage = vi.fn();
    const view = renderComponent(
      <ArticleSlashMenu
        query=""
        onSelect={onSelect}
        onInsertImage={onInsertImage}
        onClose={vi.fn()}
      />,
    );
    fireEvent.click(view.getByRole("option", { name: /callout/i }));
    expect(onSelect).toHaveBeenCalledWith(
      expect.objectContaining({ id: "callout" }),
    );

    fireEvent.click(view.getByRole("option", { name: /image/i }));
    fireEvent.change(view.getByLabelText(/image url/i), {
      target: { value: "javascript:alert(1)" },
    });
    fireEvent.click(view.getByRole("button", { name: /insert image/i }));
    expect(view.getByRole("alert")).toBeInTheDocument();
    expect(onInsertImage).not.toHaveBeenCalled();

    fireEvent.change(view.getByLabelText(/image url/i), {
      target: { value: "https://example.com/screen.png" },
    });
    fireEvent.click(view.getByRole("button", { name: /insert image/i }));
    expect(onInsertImage).toHaveBeenCalledWith(
      "https://example.com/screen.png",
      "",
    );
  });
});
