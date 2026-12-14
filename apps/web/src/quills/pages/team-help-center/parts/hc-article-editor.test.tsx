import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { HcArticleEditor } from "./hc-article-editor";

describe("HcArticleEditor", () => {
  it("toggles markdown preview and saves draft", () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const view = renderComponent(
      <HcArticleEditor
        open
        article={null}
        categories={[]}
        defaultCategoryId={null}
        busy={false}
        onOpenChange={() => {}}
        onSave={onSave}
      />,
    );
    fireEvent.change(view.getByLabelText(/Title/i), {
      target: { value: "Reset password" },
    });
    fireEvent.change(view.getByLabelText(/Markdown content/i), {
      target: { value: "Click forgot password." },
    });
    fireEvent.click(view.getByRole("button", { name: /Preview/i }));
    expect(view.getByText("Click forgot password.")).toBeInTheDocument();
    fireEvent.click(view.getByRole("button", { name: /Save draft/i }));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Reset password",
        content: "Click forgot password.",
      }),
    );
  });
});
