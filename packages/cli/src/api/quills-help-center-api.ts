import { Effect } from "effect";
import type { Credentials } from "../services/session.js";
import { KaneoApi, type Query } from "./kaneo-api.js";
import {
  HelpCenterArticlePage,
  HelpCenterArticleSummary,
  HelpCenterCategory,
  HelpCenterCategoryPage,
  QuillsContext,
  QuillsModules,
  QuillsSettingsOverview,
  QuillsWidgetSettings,
  quillsPath,
} from "./quills-api-types.js";

const MAX_PAGES = 20;

export const getQuillsContext = Effect.fnUntraced(function* (
  workspaceId: string,
  credentials?: Credentials,
) {
  const api = yield* KaneoApi;
  return yield* api.request(
    "GET",
    quillsPath(workspaceId, "/context"),
    QuillsContext,
    { credentials },
  );
});

export const getQuillsSettings = Effect.fnUntraced(function* (
  workspaceId: string,
) {
  const api = yield* KaneoApi;
  return yield* api.request(
    "GET",
    quillsPath(workspaceId, "/settings"),
    QuillsSettingsOverview,
  );
});

export const updateQuillsLabs = Effect.fnUntraced(function* (
  workspaceId: string,
  patch: Partial<Record<keyof QuillsModules, boolean>>,
) {
  const api = yield* KaneoApi;
  return yield* api.request(
    "PUT",
    quillsPath(workspaceId, "/settings/labs"),
    QuillsModules,
    { body: patch },
  );
});

export const getQuillsWidgetSettings = Effect.fnUntraced(function* (
  workspaceId: string,
) {
  const api = yield* KaneoApi;
  return yield* api.request(
    "GET",
    quillsPath(workspaceId, "/settings/widget"),
    QuillsWidgetSettings,
  );
});

export const updateQuillsWidgetSettings = Effect.fnUntraced(function* (
  workspaceId: string,
  patch: { readonly enabled?: boolean; readonly position?: string },
) {
  const api = yield* KaneoApi;
  return yield* api.request(
    "PUT",
    quillsPath(workspaceId, "/settings/widget"),
    QuillsWidgetSettings,
    { body: patch },
  );
});

export const listHelpCenterCategories = Effect.fnUntraced(function* (
  workspaceId: string,
  query?: Query,
) {
  const api = yield* KaneoApi;
  return yield* api.request(
    "GET",
    quillsPath(workspaceId, "/help-center/categories"),
    HelpCenterCategoryPage,
    { query },
  );
});

export const listAllHelpCenterCategories = Effect.fnUntraced(function* (
  workspaceId: string,
) {
  const collected: HelpCenterCategory[] = [];
  let offset = 0;
  for (let page = 0; page < MAX_PAGES; page++) {
    const response = yield* listHelpCenterCategories(workspaceId, {
      limit: 100,
      offset,
    });
    collected.push(...response.categories);
    if (response.nextOffset === null || response.nextOffset === undefined) {
      break;
    }
    offset = response.nextOffset;
  }
  return collected;
});

export const createHelpCenterCategory = Effect.fnUntraced(function* (
  workspaceId: string,
  body: {
    readonly name: string;
    readonly slug?: string;
    readonly description?: string | null;
    readonly isPublic?: boolean;
  },
) {
  const api = yield* KaneoApi;
  return yield* api.request(
    "POST",
    quillsPath(workspaceId, "/help-center/categories"),
    HelpCenterCategory,
    { body },
  );
});

export const listHelpCenterArticles = Effect.fnUntraced(function* (
  workspaceId: string,
  query?: Query,
) {
  const api = yield* KaneoApi;
  return yield* api.request(
    "GET",
    quillsPath(workspaceId, "/help-center/articles"),
    HelpCenterArticlePage,
    { query },
  );
});

export const listAllHelpCenterArticles = Effect.fnUntraced(function* (
  workspaceId: string,
) {
  const collected: HelpCenterArticleSummary[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < MAX_PAGES; page++) {
    const response = yield* listHelpCenterArticles(workspaceId, {
      limit: 100,
      status: "all",
      cursor,
    });
    collected.push(...response.articles);
    if (!response.hasMore || !response.nextCursor) {
      break;
    }
    cursor = response.nextCursor;
  }
  return collected;
});

export const createHelpCenterArticle = Effect.fnUntraced(function* (
  workspaceId: string,
  body: {
    readonly title: string;
    readonly content: string;
    readonly slug?: string;
    readonly description?: string | null;
    readonly categoryId?: string;
  },
) {
  const api = yield* KaneoApi;
  return yield* api.request(
    "POST",
    quillsPath(workspaceId, "/help-center/articles"),
    HelpCenterArticleSummary,
    { body },
  );
});

export const updateHelpCenterArticle = Effect.fnUntraced(function* (
  workspaceId: string,
  articleId: string,
  body: {
    readonly title?: string;
    readonly content?: string;
    readonly slug?: string;
    readonly description?: string | null;
    readonly categoryId?: string;
    readonly published?: boolean;
  },
) {
  const api = yield* KaneoApi;
  return yield* api.request(
    "PATCH",
    quillsPath(
      workspaceId,
      `/help-center/articles/${encodeURIComponent(articleId)}`,
    ),
    HelpCenterArticleSummary,
    { body },
  );
});
