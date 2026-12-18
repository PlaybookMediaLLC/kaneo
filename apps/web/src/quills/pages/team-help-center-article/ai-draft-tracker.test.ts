import { act } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderQuillsHook } from "../../test/render";
import {
  clearAiDraft,
  isAiGeneratedDraft,
  markAiDraft,
  useAiDraftTracker,
} from "./ai-draft-tracker";

describe("ai-draft-tracker", () => {
  it("marks AI-generated drafts and clears when manually edited or published", () => {
    const marked = markAiDraft({}, "fr", "2026-01-02T00:00:00.000Z");
    expect(
      isAiGeneratedDraft(marked, "fr", {
        status: "draft",
        updatedAt: "2026-01-02T00:00:00.000Z",
      }),
    ).toBe(true);
    // Newer timestamp after manual save no longer matches AI snapshot.
    expect(
      isAiGeneratedDraft(marked, "fr", {
        status: "draft",
        updatedAt: "2026-01-03T00:00:00.000Z",
      }),
    ).toBe(false);
    // Published translations are not marked as AI drafts.
    expect(
      isAiGeneratedDraft(marked, "fr", {
        status: "published",
        updatedAt: "2026-01-02T00:00:00.000Z",
      }),
    ).toBe(false);
    expect(clearAiDraft(marked, "fr")).toEqual({});
  });

  it("caps polling at 20 ticks even when onRefetch changes identity and clears pending on article switch", () => {
    vi.useFakeTimers();
    try {
      const calls = vi.fn();
      const { result, rerender } = renderQuillsHook(
        (props: {
          articleId: string;
          onRefetch: () => void;
          translations?: {
            locale: string;
            status: string;
            updatedAt: string;
          }[];
        }) =>
          useAiDraftTracker({
            workspaceId: "ws-1",
            articleId: props.articleId,
            translations: props.translations ?? [],
            onRefetch: props.onRefetch,
          }),
        {
          initialProps: {
            articleId: "art-1",
            onRefetch: () => calls(),
            translations: [] as {
              locale: string;
              status: string;
              updatedAt: string;
            }[],
          },
        },
      );

      act(() => {
        result.current.startAiRequest("fr", null);
      });
      // Re-render with a new onRefetch closure between ticks; timer must NOT reset ticks to 0.
      for (let i = 0; i < 25; i++) {
        rerender({
          articleId: "art-1",
          onRefetch: () => calls(),
          translations: [],
        });
        act(() => {
          vi.advanceTimersByTime(3000);
        });
      }
      expect(calls).toHaveBeenCalledTimes(20);
      expect(result.current.pendingLocales.size).toBe(0);

      // Pending locales reset synchronously on switch even when Article B already has cached translations.
      act(() => {
        result.current.startAiRequest("de", null);
      });
      expect(result.current.pendingLocales.has("de")).toBe(true);
      rerender({
        articleId: "art-2",
        onRefetch: () => calls(),
        translations: [
          {
            locale: "de",
            status: "draft",
            updatedAt: "2026-01-05T00:00:00.000Z",
          },
        ],
      });
      expect(result.current.pendingLocales.size).toBe(0);
      expect(result.current.aiDrafts.de).toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
  });
});
