import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import {
  HcArticleMetaFields,
  type ArticleDraft,
} from "./hc-article-meta-fields";

const draft: ArticleDraft = {
  title: "Reset password",
  slug: "reset-password",
  description: "How to reset",
  categoryId: "cat_1",
  content: "Body",
};

describe("HcArticleMetaFields", () => {
  it("renders metadata fields and propagates edits", () => {
    const onFieldChange = vi.fn();
    const view = renderComponent(
      <HcArticleMetaFields
        draft={draft}
        categoryItems={[{ value: "cat_1", label: "Account" }]}
        onFieldChange={onFieldChange}
      />,
    );
    fireEvent.change(view.getByLabelText(/^Title$/i), {
      target: { value: "Update password" },
    });
    expect(onFieldChange).toHaveBeenCalledWith("title", "Update password");
    fireEvent.change(view.getByLabelText(/^Slug$/i), {
      target: { value: "update-password" },
    });
    expect(onFieldChange).toHaveBeenCalledWith("slug", "update-password");
  });
});
