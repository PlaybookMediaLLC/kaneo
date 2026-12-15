import { act } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderQuillsHook } from "../../test/render";
import { useHelpCenterDnd } from "./use-help-center-dnd";

describe("useHelpCenterDnd", () => {
  it("tracks active drag label and clears on cancel", () => {
    const onDropAction = vi.fn();
    const { result } = renderQuillsHook(
      () =>
        useHelpCenterDnd({
          categories: [],
          orderedIds: [],
          canReorderArticles: false,
          onDropAction,
        }),
      {},
    );
    act(() => {
      result.current.onDragStart({
        active: {
          data: {
            current: {
              type: "article",
              id: "a1",
              categoryId: "c1",
              label: "Guide",
            },
          },
        },
      } as never);
    });
    expect(result.current.dragLabel).toBe("Guide");
    act(() => {
      result.current.onDragCancel();
    });
    expect(result.current.dragLabel).toBeNull();
  });
});
