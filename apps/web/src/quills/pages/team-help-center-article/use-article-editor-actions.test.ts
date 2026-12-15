import { describe, expect, it, vi } from "vite-plus/test";
import { getHelpCenterArticleFixture } from "../../api/team/get-help-center-article.fixture";
import { persistArticleDraft } from "./use-article-editor-actions";

describe("persistArticleDraft", () => {
  it("creates a new article when current is null and skips unchanged edits", async () => {
    const created = getHelpCenterArticleFixture.ok();
    const create = { mutateAsync: vi.fn(async () => created) } as never;
    const update = { mutateAsync: vi.fn() } as never;

    const result = await persistArticleDraft({
      workspaceId: "ws-1",
      current: null,
      draft: {
        title: "New guide",
        slug: "",
        description: "",
        content: "Body",
        categoryId: "",
      },
      create,
      update,
    });
    expect(result).toBe(created);
    expect(
      (create as { mutateAsync: ReturnType<typeof vi.fn> }).mutateAsync,
    ).toHaveBeenCalledOnce();
  });
});
