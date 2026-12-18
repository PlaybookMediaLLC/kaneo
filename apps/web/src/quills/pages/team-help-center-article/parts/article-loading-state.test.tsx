import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { ArticleLoadingState } from "./article-loading-state";

describe("ArticleLoadingState", () => {
  it("renders back button and forwards click", () => {
    const onBack = vi.fn();
    const { getByRole } = renderComponent(
      <ArticleLoadingState
        loading
        problem={null}
        onBack={onBack}
        onRetry={vi.fn()}
      />,
    );
    fireEvent.click(getByRole("button"));
    expect(onBack).toHaveBeenCalledOnce();
  });
});
