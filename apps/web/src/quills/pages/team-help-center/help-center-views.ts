import { useStoredState } from "../../ui/upstream";
import type {
  HelpCenterGroupBy,
  HelpCenterOrderBy,
} from "./help-center-search";

export interface HelpCenterSavedView {
  id: string;
  name: string;
  categoryId?: string;
  status?: "all" | "draft" | "published";
  authorId?: string;
  groupBy: HelpCenterGroupBy;
  orderBy: HelpCenterOrderBy;
}

export interface HelpCenterDisplayPrefs {
  groupBy: HelpCenterGroupBy;
  orderBy: HelpCenterOrderBy;
}

const DEFAULT_DISPLAY: HelpCenterDisplayPrefs = {
  groupBy: "none",
  orderBy: "updated",
};

const VALID_GROUP_BY = new Set<HelpCenterGroupBy>([
  "none",
  "category",
  "status",
]);
const VALID_ORDER_BY = new Set<HelpCenterOrderBy>([
  "updated",
  "newest",
  "oldest",
  "views",
  "manual",
]);
const VALID_STATUS = new Set(["all", "draft", "published"]);

function parseDisplayPrefs(raw: unknown): HelpCenterDisplayPrefs {
  if (!raw || typeof raw !== "object") return DEFAULT_DISPLAY;
  const candidate = raw as Record<string, unknown>;
  return {
    groupBy: VALID_GROUP_BY.has(candidate.groupBy as HelpCenterGroupBy)
      ? (candidate.groupBy as HelpCenterGroupBy)
      : DEFAULT_DISPLAY.groupBy,
    orderBy: VALID_ORDER_BY.has(candidate.orderBy as HelpCenterOrderBy)
      ? (candidate.orderBy as HelpCenterOrderBy)
      : DEFAULT_DISPLAY.orderBy,
  };
}

function parseSavedViews(raw: unknown): HelpCenterSavedView[] {
  if (!Array.isArray(raw)) return [];
  const result: HelpCenterSavedView[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    if (typeof row.id !== "string" || typeof row.name !== "string") continue;
    const prefs = parseDisplayPrefs(row);
    result.push({
      id: row.id,
      name: row.name,
      categoryId:
        typeof row.categoryId === "string" ? row.categoryId : undefined,
      status: VALID_STATUS.has(row.status as string)
        ? (row.status as "all" | "draft" | "published")
        : undefined,
      authorId: typeof row.authorId === "string" ? row.authorId : undefined,
      groupBy: prefs.groupBy,
      orderBy: prefs.orderBy,
    });
  }
  return result;
}

/** Appends a new saved view with a trimmed name and returns the updated list. */
export function addSavedView(
  views: readonly HelpCenterSavedView[],
  input: Omit<HelpCenterSavedView, "id">,
  id: string,
): HelpCenterSavedView[] {
  const name = input.name.trim();
  if (!name) return [...views];
  return [...views, { ...input, id, name }];
}

/** Removes a saved view by ID. */
export function deleteSavedView(
  views: readonly HelpCenterSavedView[],
  id: string,
): HelpCenterSavedView[] {
  return views.filter((view) => view.id !== id);
}

/** Per-workspace Help Center display preferences and saved filter views in browser storage. */
export function useHelpCenterViews(workspaceId: string) {
  const [display, setDisplay] = useStoredState<HelpCenterDisplayPrefs>(
    `quills:hc-display:${workspaceId}`,
    parseDisplayPrefs,
    DEFAULT_DISPLAY,
  );
  const [views, setViews] = useStoredState<HelpCenterSavedView[]>(
    `quills:hc-views:${workspaceId}`,
    parseSavedViews,
    [],
  );
  const saveView = (input: Omit<HelpCenterSavedView, "id">) => {
    const id = `hc_view_${Date.now()}_${views.length + 1}`;
    setViews((current) => addSavedView(current, input, id));
    return id;
  };
  const removeView = (id: string) => {
    setViews((current) => deleteSavedView(current, id));
  };
  return { display, setDisplay, views, saveView, removeView };
}
