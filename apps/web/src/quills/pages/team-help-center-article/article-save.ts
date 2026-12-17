import type { GetHelpCenterArticleResponse } from "../../api/team/get-help-center-article";
import type { PortalProblem } from "../../core/types";

export const TITLE_MAX = 200;
export const DESCRIPTION_MAX = 300;
export const SLUG_MAX = 200;
export const CONTENT_MAX = 100000;
export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export interface ArticleDraft {
  title: string;
  slug: string;
  description: string;
  categoryId: string;
  content: string;
}

export interface ArticleDraftError {
  field: "title" | "slug" | "content";
  key: string;
}

/** Converts an API article into editable draft state. */
export function draftFromArticle(
  article: GetHelpCenterArticleResponse | null,
  fallbackCategoryId = "",
  initialTitle = "",
): ArticleDraft {
  return {
    title: article?.title ?? initialTitle,
    slug: article?.slug ?? "",
    description: article?.description ?? "",
    categoryId: article?.category.id ?? fallbackCategoryId,
    content: article?.content ?? "",
  };
}

/** Validates required fields and slug format before calling create/update. */
export function validateArticleDraft(
  draft: ArticleDraft,
): ArticleDraftError | null {
  if (!draft.title.trim()) {
    return { field: "title", key: "team-help-center.editor.titleRequired" };
  }
  if (!draft.content.trim()) {
    return { field: "content", key: "team-help-center.editor.contentRequired" };
  }
  const slug = draft.slug.trim();
  if (slug && !SLUG_PATTERN.test(slug)) {
    return { field: "slug", key: "team-help-center.slugInvalid" };
  }
  return null;
}

/** Computes only the changed fields between the stored article and local draft, or null if unchanged. */
export function buildArticlePatch(
  stored: GetHelpCenterArticleResponse,
  draft: ArticleDraft,
) {
  const patch: {
    title?: string;
    slug?: string;
    description?: string | null;
    categoryId?: string;
    content?: string;
  } = {};
  const title = draft.title.trim();
  const slug = draft.slug.trim();
  const description = draft.description.trim();
  const content = draft.content.trim();
  if (title !== stored.title) patch.title = title;
  if (slug && slug !== stored.slug) patch.slug = slug;
  if (description !== (stored.description ?? ""))
    patch.description = description || null;
  if (draft.categoryId && draft.categoryId !== stored.category.id)
    patch.categoryId = draft.categoryId;
  if (content !== stored.content) patch.content = content;
  return Object.keys(patch).length > 0 ? patch : null;
}

/** Extracts an inline slug error message when the API rejects a slug (400 validation or 409 collision). */
export function slugErrorFromProblem(
  problem: PortalProblem | null,
): string | null {
  if (!problem) return null;
  if (problem.kind === "invalid" || problem.kind === "conflict") {
    const issue = problem.issues?.find((item) => item.path === "slug");
    if (issue) return issue.message || problem.kind;
  }
  return null;
}
