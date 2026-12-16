import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { ListHelpCenterCategoriesResponse } from "../../api/team/list-help-center-categories";
import { useSearchPatch } from "../../core/use-search-patch";
import { useGetHelpCenterSettings } from "../../hooks/team/use-get-help-center-settings";
import { useListCustomDomains } from "../../hooks/team/use-list-custom-domains";
import { useListHelpCenterArticlesInfinite } from "../../hooks/team/use-list-help-center-articles-infinite";
import { useListHelpCenterCategories } from "../../hooks/team/use-list-help-center-categories";
import { useTeamRuntime } from "../../team/runtime";
import { teamHref } from "../../team/team-href";
import { useKeyShortcuts } from "../../ui/inbox/use-key-shortcuts";
import { useListNavigation } from "../../ui/inbox/use-list-navigation";
import { toast, useDebouncedValue } from "../../ui/upstream";
import {
  groupAndSortArticles,
  helpCenterSearchSchema,
  uniqueAuthors,
  type HelpCenterTab,
  type ListedArticle,
} from "./help-center-search";
import { useListSelection } from "../../ui/inbox/use-list-selection";
import { useHelpCenterViews } from "./help-center-views";
import { useHelpCenterActions } from "./use-help-center-actions";

type Category = ListHelpCenterCategoriesResponse["categories"][number];

interface HelpCenterDerivedInput {
  categories: readonly Category[];
  pages: readonly { articles?: readonly ListedArticle[] }[] | undefined;
  isTrash: boolean;
  activeTab: HelpCenterTab;
  categoryId: string | undefined;
  status: string;
  debouncedSearch: string;
  authorId: string;
  hasNextPage: boolean;
  canUpdate: boolean;
  display: {
    groupBy: "none" | "category" | "status";
    orderBy: "updated" | "newest" | "oldest" | "views" | "manual";
  };
  t: ReturnType<typeof useTranslation<"quills">>["t"];
}

function useHelpCenterQueries(input: {
  workspaceId: string;
  isTrash: boolean;
  categoryId: string | undefined;
  status: "all" | "draft" | "published";
  searchText: string;
  orderBy: string;
}) {
  const team = useTeamRuntime();
  const param = { workspaceId: input.workspaceId };
  const categories = useListHelpCenterCategories(
    { param, query: { deleted: "false", offset: "0", limit: "100" } },
    team.viewer,
  );
  const deletedCategories = useListHelpCenterCategories(
    {
      param: { workspaceId: input.isTrash ? input.workspaceId : "" },
      query: { deleted: "true", offset: "0", limit: "100" },
    },
    team.viewer,
  );
  const articles = useListHelpCenterArticlesInfinite(
    {
      param,
      query: {
        categoryId:
          !input.isTrash && input.categoryId ? input.categoryId : undefined,
        status: input.isTrash ? "all" : input.status,
        search: input.searchText || undefined,
        deleted: input.isTrash ? "true" : "false",
        sort: input.orderBy === "oldest" ? "oldest" : "newest",
        limit: "100",
      },
    },
    team.viewer,
  );
  const settings = useGetHelpCenterSettings({ param }, team.viewer);
  const domains = useListCustomDomains(
    {
      param: {
        workspaceId: team.permissions.manageSettings ? input.workspaceId : "",
      },
    },
    team.viewer,
  );
  return { categories, deletedCategories, articles, settings, domains };
}

function useHelpCenterShortcuts(input: {
  orderedIds: readonly string[];
  activeId: string | null;
  setActiveId: (id: string | null) => void;
  peekId: string | null;
  setPeekId: (updater: (current: string | null) => string | null) => void;
  isTrash: boolean;
  enabled: boolean;
  onOpen: (id: string) => void;
  onNewArticle: () => void;
  onToggleSelect: (id: string, shift: boolean) => void;
}) {
  const { permissions } = useTeamRuntime();
  const canSelect = input.isTrash ? permissions.delete : permissions.update;
  useListNavigation({
    ids: input.orderedIds,
    activeId: input.activeId,
    onMove: input.setActiveId,
    onOpen: input.isTrash ? undefined : input.onOpen,
    onBack: input.peekId ? () => input.setPeekId(() => null) : undefined,
    enabled: input.enabled,
  });
  useKeyShortcuts(
    {
      space:
        !input.isTrash && input.activeId
          ? () =>
              input.setPeekId((cur) =>
                cur === input.activeId ? null : input.activeId,
              )
          : undefined,
      x:
        input.activeId && canSelect
          ? () => input.onToggleSelect(input.activeId!, false)
          : undefined,
      "shift+x":
        input.activeId && canSelect
          ? () => input.onToggleSelect(input.activeId!, true)
          : undefined,
      c: !input.isTrash && permissions.create ? input.onNewArticle : undefined,
    },
    input.enabled,
  );
}

const TAB_TITLE_KEY = {
  redirects: "team-help-center.redirects.title",
  insights: "content-admin.hc.tabs.insights",
  freshness: "content-admin.hc.tabs.freshness",
  settings: "content-admin.hc.tabs.settings",
} as const;

function resolveHelpCenterTitle(
  activeTab: HelpCenterTab,
  isTrash: boolean,
  categoryName: string | undefined,
  t: ReturnType<typeof useTranslation<"quills">>["t"],
) {
  if (activeTab !== "articles") return t(TAB_TITLE_KEY[activeTab]);
  if (isTrash) return t("team-help-center.categoryTree.trash");
  return categoryName ?? t("team-help-center.title");
}

function computeCanReorder(input: {
  isTrash: boolean;
  isSubTab: boolean;
  categoryId: string | undefined;
  status: string;
  debouncedSearch: string;
  authorId: string;
  hasNextPage: boolean;
  canUpdate: boolean;
  orderBy: string;
}) {
  if (input.isTrash || input.isSubTab || !input.categoryId) return false;
  if (input.status !== "all" || input.debouncedSearch || input.authorId)
    return false;
  return !input.hasNextPage && input.canUpdate && input.orderBy === "manual";
}

function useHelpCenterModalState(workspaceId: string) {
  const [peekId, setPeekId] = useState<string | null>(null);
  const [categoryModal, setCategoryModal] = useState<{
    open: boolean;
    category: Category | null;
    parentId: string | null;
  }>({ open: false, category: null, parentId: null });
  const [deletingCategory, setDeletingCategory] = useState<Category | null>(
    null,
  );
  const [savingView, setSavingView] = useState(false);

  useEffect(() => {
    void workspaceId;
    setPeekId(null);
    setCategoryModal({ open: false, category: null, parentId: null });
    setDeletingCategory(null);
    setSavingView(false);
  }, [workspaceId]);

  return {
    peekId,
    setPeekId,
    categoryModal,
    setCategoryModal,
    deletingCategory,
    setDeletingCategory,
    savingView,
    setSavingView,
  };
}

function computeHelpCenterDerived(input: HelpCenterDerivedInput) {
  const allArticles =
    input.pages?.flatMap((page) => page?.articles ?? []) ?? [];
  const canReorderArticles = computeCanReorder({
    isTrash: input.isTrash,
    isSubTab: input.activeTab !== "articles",
    categoryId: input.categoryId,
    status: input.status,
    debouncedSearch: input.debouncedSearch,
    authorId: input.authorId,
    hasNextPage: input.hasNextPage,
    canUpdate: input.canUpdate,
    orderBy: input.display.orderBy,
  });
  const groups = groupAndSortArticles(allArticles, {
    groupBy: canReorderArticles ? "none" : input.display.groupBy,
    orderBy: input.display.orderBy,
    authorId: input.authorId || null,
    labels: {
      all: input.t("team-help-center.articlesListLabel"),
      draft: input.t("team-help-center.status.draft"),
      published: input.t("team-help-center.status.published"),
      scheduled: input.t("team-help-center.status.scheduled"),
    },
  });
  const orderedIds = groups.flatMap((group) =>
    group.items.map((item) => item.id),
  );
  const currentCategory = input.categories.find(
    (c) => c.id === input.categoryId,
  );
  return {
    allArticles,
    authors: uniqueAuthors(allArticles),
    canReorderArticles,
    groups,
    orderedIds,
    title: resolveHelpCenterTitle(
      input.activeTab,
      input.isTrash,
      currentCategory?.name,
      input.t,
    ),
  };
}

function useHelpCenterFilters(
  workspaceId: string,
  rawSearch: Record<string, unknown>,
) {
  const patchSearch = useSearchPatch();
  const search = helpCenterSearchSchema.parse(rawSearch);
  const [queryText, setQueryText] = useState(search.q ?? "");
  const debouncedSearch = useDebouncedValue(queryText.trim(), 250);
  const [authorId, setAuthorId] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const views = useHelpCenterViews(workspaceId);

  useEffect(() => {
    void workspaceId;
    setAuthorId("");
    setActiveId(null);
  }, [workspaceId]);

  useEffect(() => {
    setQueryText(search.q ?? "");
  }, [search.q, workspaceId]);

  const activeTab: HelpCenterTab = search.tab ?? "articles";
  return {
    patchSearch,
    search,
    isTrash: Boolean(search.deleted),
    activeTab,
    isSubTab: activeTab !== "articles",
    status: search.status ?? ("all" as const),
    queryText,
    setQueryText,
    debouncedSearch,
    authorId,
    setAuthorId,
    activeId,
    setActiveId,
    ...views,
  };
}

function useArticleRoutes(workspaceId: string, categoryId: string | undefined) {
  const navigate = useNavigate();
  const articleHref = (id: string) =>
    teamHref(workspaceId, `/help-center/${id}`);
  return {
    articleHref,
    openArticle: (id: string) => void navigate({ to: articleHref(id) }),
    newArticle: () =>
      void navigate({
        to: articleHref("new"),
        search: categoryId ? { categoryId } : undefined,
      }),
  };
}

function useHelpCenterBindings(input: {
  workspaceId: string;
  f: ReturnType<typeof useHelpCenterFilters>;
  modals: ReturnType<typeof useHelpCenterModalState>;
  orderedIds: readonly string[];
}) {
  const { t } = useTranslation("quills");
  const selection = useListSelection(input.orderedIds);
  const routes = useArticleRoutes(input.workspaceId, input.f.search.categoryId);
  useHelpCenterShortcuts({
    orderedIds: input.orderedIds,
    activeId: input.f.activeId,
    setActiveId: input.f.setActiveId,
    peekId: input.modals.peekId,
    setPeekId: input.modals.setPeekId,
    isTrash: input.f.isTrash,
    onOpen: routes.openArticle,
    onNewArticle: routes.newArticle,
    onToggleSelect: selection.toggle,
    enabled:
      !input.f.isSubTab &&
      !input.modals.categoryModal.open &&
      !input.modals.deletingCategory &&
      !input.modals.savingView,
  });
  const handleSaveView = (name: string) => {
    input.f.saveView({
      name,
      categoryId: input.f.search.categoryId,
      status: input.f.status,
      authorId: input.f.authorId || undefined,
      groupBy: input.f.display.groupBy,
      orderBy: input.f.display.orderBy,
    });
    input.modals.setSavingView(false);
    toast.success(t("team-help-center.views.saved", { name }));
  };
  return { selection, ...routes, handleSaveView };
}

/** Composes queries, filters, shortcuts, modals, and mutations for TeamHelpCenterPage. */
export function useHelpCenterState(
  workspaceId: string,
  rawSearch: Record<string, unknown>,
) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const f = useHelpCenterFilters(workspaceId, rawSearch);
  const modals = useHelpCenterModalState(workspaceId);
  const actions = useHelpCenterActions(workspaceId);
  const queries = useHelpCenterQueries({
    workspaceId,
    isTrash: f.isTrash,
    categoryId: f.search.categoryId,
    status: f.status,
    searchText: f.debouncedSearch,
    orderBy: f.display.orderBy,
  });
  const liveCategories = queries.categories.data?.categories ?? [];
  const derived = computeHelpCenterDerived({
    categories: liveCategories,
    pages: queries.articles.data?.pages,
    isTrash: f.isTrash,
    activeTab: f.activeTab,
    categoryId: f.search.categoryId,
    status: f.status,
    debouncedSearch: f.debouncedSearch,
    authorId: f.authorId,
    hasNextPage: Boolean(queries.articles.hasNextPage),
    canUpdate: team.permissions.update,
    display: f.display,
    t,
  });
  const bound = useHelpCenterBindings({
    workspaceId,
    f,
    modals,
    orderedIds: derived.orderedIds,
  });
  return {
    team,
    ...f,
    ...modals,
    ...bound,
    actions,
    ...queries,
    liveCategories,
    ...derived,
  };
}
