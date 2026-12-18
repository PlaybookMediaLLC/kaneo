import { useLocation, useNavigate } from "@tanstack/react-router";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { GetHelpCenterArticleResponse } from "../../api/team/get-help-center-article";
import { helpCenterArticleUrl } from "../../core/help-center-url";
import { useGetAssistantSettings } from "../../hooks/team/use-get-assistant-settings";
import { useGetHelpCenterArticle } from "../../hooks/team/use-get-help-center-article";
import { useGetHelpCenterSettings } from "../../hooks/team/use-get-help-center-settings";
import { useListCustomDomains } from "../../hooks/team/use-list-custom-domains";
import { useListHelpCenterArticleFeedbackReasons } from "../../hooks/team/use-list-help-center-article-feedback-reasons";
import { useListHelpCenterArticleTranslations } from "../../hooks/team/use-list-help-center-article-translations";
import { useListHelpCenterArticles } from "../../hooks/team/use-list-help-center-articles";
import { useListHelpCenterCategories } from "../../hooks/team/use-list-help-center-categories";
import { useTeamRuntime } from "../../team/runtime";
import { teamHref } from "../../team/team-href";
import { useKeyShortcuts } from "../../ui/inbox/use-key-shortcuts";
import { useAiDraftTracker } from "./ai-draft-tracker";
import {
  draftFromArticle,
  slugErrorFromProblem,
  type ArticleDraft,
} from "./article-save";
import { useArticleEditorActions } from "./use-article-editor-actions";

function useArticleEditorQueries(
  workspaceId: string,
  articleId: string,
  isNew: boolean,
) {
  const team = useTeamRuntime();
  const param = { workspaceId };
  const liveParam = { workspaceId: isNew ? "" : workspaceId, articleId };
  const manageParam = {
    workspaceId: team.permissions.manageSettings ? workspaceId : "",
  };
  return {
    articleQuery: useGetHelpCenterArticle({ param: liveParam }, team.viewer),
    categories: useListHelpCenterCategories(
      { param, query: { deleted: "false", offset: "0", limit: "100" } },
      team.viewer,
    ),
    linkable: useListHelpCenterArticles(
      { param, query: { deleted: "false", limit: "50" } },
      team.viewer,
    ),
    translations: useListHelpCenterArticleTranslations(
      { param: liveParam },
      team.viewer,
    ),
    feedbackReasons: useListHelpCenterArticleFeedbackReasons(
      { param: liveParam, query: { limit: "20" } },
      team.viewer,
    ),
    settings: useGetHelpCenterSettings({ param }, team.viewer),
    domains: useListCustomDomains({ param: manageParam }, team.viewer),
    assistant: useGetAssistantSettings({ param: manageParam }, team.viewer),
  };
}

function parseArticleSearch(
  params: Record<string, string>,
  search: Record<string, unknown>,
) {
  const articleId = params.articleId ?? "new";
  return {
    articleId,
    isNew: articleId === "new",
    initialCategoryId:
      typeof search.categoryId === "string" ? search.categoryId : "",
    initialTab: (search.tab === "translations" ? "translations" : "content") as
      | "content"
      | "translations",
    initialLocale: typeof search.locale === "string" ? search.locale : "",
  };
}

function resolvePublicArticleUrl(input: {
  workspaceId: string;
  article: GetHelpCenterArticleResponse | null;
  defaultLocale: string;
  domains:
    | readonly { kind: string; domain: string; active: boolean }[]
    | undefined;
}) {
  if (!input.article || input.article.status !== "published") return null;
  return helpCenterArticleUrl({
    workspaceId: input.workspaceId,
    locale: input.defaultLocale,
    urlId: input.article.urlId,
    slug: input.article.slug,
    origin: window.location.origin,
    domains: input.domains,
  });
}

function useDraftTitle(isNew: boolean) {
  const { viewer, workspaceId } = useTeamRuntime();
  return useLocation({
    select: ({ state }) =>
      isNew &&
      "hcDraftWorkspace" in state &&
      state.hcDraftWorkspace === workspaceId &&
      "hcDraftViewer" in state &&
      state.hcDraftViewer === viewer.id &&
      "hcDraftTitle" in state &&
      typeof state.hcDraftTitle === "string"
        ? state.hcDraftTitle
        : "",
  });
}

function useArticleDraftSync(
  scopeKey: string,
  current: GetHelpCenterArticleResponse | null,
  { initialCategoryId, isNew }: ReturnType<typeof parseArticleSearch>,
) {
  const initialTitle = useDraftTitle(isNew);
  const [draft, setDraft] = useState<ArticleDraft>(() =>
    draftFromArticle(current, initialCategoryId, initialTitle),
  );
  const [loadedAt, setLoadedAt] = useState<string | null>(
    current?.updatedAt ?? null,
  );
  const [dirty, setDirty] = useState(false);
  const latest = useRef({ current, initialCategoryId, initialTitle });
  useLayoutEffect(() => {
    latest.current = { current, initialCategoryId, initialTitle };
  });

  useEffect(() => {
    void scopeKey;
    const { current: next, initialCategoryId: catId } = latest.current;
    setDraft(draftFromArticle(next, catId, latest.current.initialTitle));
    setLoadedAt(next?.updatedAt ?? null);
    setDirty(false);
  }, [scopeKey]);

  useEffect(() => {
    if (dirty) return;
    if (!current) {
      if (loadedAt !== null) {
        setDraft(draftFromArticle(null, initialCategoryId, initialTitle));
        setLoadedAt(null);
      }
      return;
    }
    if (loadedAt === current.updatedAt && draft.title === current.title) return;
    setDraft(draftFromArticle(current, initialCategoryId, initialTitle));
    setLoadedAt(current.updatedAt);
  }, [current, dirty, loadedAt, draft.title, initialCategoryId, initialTitle]);

  const reloadRemote = () => {
    if (!current) return;
    setDraft(draftFromArticle(current));
    setLoadedAt(current.updatedAt);
    setDirty(false);
  };

  return {
    draft,
    setDraft,
    loadedAt,
    setLoadedAt,
    dirty,
    setDirty,
    staleRemote: Boolean(
      current && dirty && loadedAt && current.updatedAt !== loadedAt,
    ),
    reloadRemote,
  };
}

interface CreatedArticleRecord {
  workspaceId: string;
  originArticleId: string;
  article: GetHelpCenterArticleResponse;
}

function matchCreatedArticle(
  created: CreatedArticleRecord | null,
  workspaceId: string,
  articleId: string,
) {
  if (!created || created.workspaceId !== workspaceId) return null;
  if (created.article.id === articleId || created.originArticleId === articleId)
    return created.article;
  return null;
}

function useResetOnScopeChange(scopeKey: string, onReset: () => void) {
  const prevScope = useRef(scopeKey);
  const latest = useRef(onReset);
  useLayoutEffect(() => {
    latest.current = onReset;
  });
  useEffect(() => {
    if (prevScope.current === scopeKey) return;
    prevScope.current = scopeKey;
    latest.current();
  }, [scopeKey]);
}

function promoteCreatedRecord(
  created: CreatedArticleRecord | null,
  workspaceId: string,
  articleId: string,
): CreatedArticleRecord | null {
  if (
    created &&
    created.workspaceId === workspaceId &&
    created.article.id === articleId
  ) {
    return { ...created, originArticleId: "" };
  }
  return null;
}

function useArticleEditorState(
  workspaceId: string,
  parsed: ReturnType<typeof parseArticleSearch>,
  queries: ReturnType<typeof useArticleEditorQueries>,
) {
  const navigate = useNavigate();
  const [created, setCreated] = useState<CreatedArticleRecord | null>(null);
  const current =
    queries.articleQuery.data ??
    matchCreatedArticle(created, workspaceId, parsed.articleId);
  const { viewer } = useTeamRuntime();
  const scopeKey = `${workspaceId}:${viewer.id}:${parsed.articleId}`;
  const [tab, setTab] = useState<"content" | "translations">(parsed.initialTab);
  const [focusLocale, setFocusLocale] = useState(parsed.initialLocale);
  const sync = useArticleDraftSync(scopeKey, current, parsed);
  const back = () =>
    void navigate({ to: teamHref(workspaceId, "/help-center") });
  const onSynced = (saved: GetHelpCenterArticleResponse, wasNew: boolean) => {
    sync.setDraft(draftFromArticle(saved));
    sync.setLoadedAt(saved.updatedAt);
    sync.setDirty(false);
    if (!wasNew) return;
    setCreated({
      workspaceId,
      originArticleId: parsed.articleId,
      article: saved,
    });
    void navigate({
      to: teamHref(workspaceId, `/help-center/${saved.id}`),
      replace: true,
    });
  };
  const actions = useArticleEditorActions({
    workspaceId,
    current,
    draft: sync.draft,
    dirty: sync.dirty,
    onLoadedAt: sync.setLoadedAt,
    onBack: back,
    onSynced,
  });
  useResetOnScopeChange(scopeKey, () => {
    setCreated((cur) =>
      promoteCreatedRecord(cur, workspaceId, parsed.articleId),
    );
    setTab(parsed.initialTab);
    setFocusLocale(parsed.initialLocale);
    actions.resetErrors();
  });
  return {
    current,
    tab,
    setTab,
    focusLocale,
    setFocusLocale,
    sync,
    back,
    actions,
  };
}

function useArticleEditorBindings(input: {
  workspaceId: string;
  articleId: string;
  queries: ReturnType<typeof useArticleEditorQueries>;
  state: ReturnType<typeof useArticleEditorState>;
}) {
  const team = useTeamRuntime();
  const { refetch: refetchQuery } = input.queries.translations;
  const refetchTranslations = useCallback(
    () => void refetchQuery(),
    [refetchQuery],
  );
  const aiTracker = useAiDraftTracker({
    workspaceId: input.workspaceId,
    articleId: input.state.current?.id ?? input.articleId,
    translations: input.queries.translations.data?.translations ?? [],
    onRefetch: refetchTranslations,
  });
  const canEdit =
    team.permissions.update &&
    (input.state.current !== null || team.permissions.create);
  const defaultLocale = input.queries.settings.data?.locales.default ?? "en";
  const publicUrl = resolvePublicArticleUrl({
    workspaceId: input.workspaceId,
    article: input.state.current,
    defaultLocale,
    domains: input.queries.domains.data?.domains,
  });
  const active = canEdit && input.state.tab === "content";
  useKeyShortcuts(
    {
      "mod+s": active ? () => void input.state.actions.saveDraft() : undefined,
      s:
        active && input.state.current
          ? () =>
              void input.state.actions.setPublished(
                input.state.current?.status !== "published",
              )
          : undefined,
    },
    true,
  );
  return { team, aiTracker, canEdit, defaultLocale, publicUrl };
}

/** Composes queries, draft state, concurrent-edit tracking, and save/publish/delete actions for TeamHelpCenterArticlePage. */
export function useArticleEditor(
  workspaceId: string,
  params: Record<string, string>,
  search: Record<string, unknown>,
) {
  const parsed = parseArticleSearch(params, search);
  const queries = useArticleEditorQueries(
    workspaceId,
    parsed.articleId,
    parsed.isNew,
  );
  const state = useArticleEditorState(workspaceId, parsed, queries);
  const bound = useArticleEditorBindings({
    workspaceId,
    articleId: parsed.articleId,
    queries,
    state,
  });
  const slugError = slugErrorFromProblem(state.actions.problem);
  return {
    ...bound,
    isNew: parsed.isNew,
    ...queries,
    ...state.actions,
    current: state.current,
    tab: state.tab,
    setTab: state.setTab,
    focusLocale: state.focusLocale,
    setFocusLocale: state.setFocusLocale,
    draft: state.sync.draft,
    dirty: state.sync.dirty,
    staleRemote: state.sync.staleRemote,
    reloadRemote: state.sync.reloadRemote,
    back: state.back,
    slugError,
    generalProblem: slugError ? null : state.actions.problem,
    patchDraft: (patch: Partial<ArticleDraft>) => {
      state.sync.setDraft((prev) => ({ ...prev, ...patch }));
      state.sync.setDirty(true);
      state.actions.clearValidation();
    },
  };
}
