import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { ListHelpCenterCategoriesResponse } from "../../../api/team/list-help-center-categories";
import { CommandPalette } from "../../../ui/inbox/command-palette";
import { useKeyShortcuts } from "../../../ui/inbox/use-key-shortcuts";
import type { ListedArticle } from "../help-center-search";

type Category = ListHelpCenterCategoriesResponse["categories"][number];

interface PaletteEntry {
  id: string;
  label: string;
  meta?: string;
  run: () => void;
}

export interface HelpCenterCommandPaletteProps {
  articles: readonly ListedArticle[];
  categories: readonly Category[];
  canCreate: boolean;
  canManage: boolean;
  onNewArticle: () => void;
  onNewCategory: () => void;
  onOpenArticle: (articleId: string) => void;
  onSelectCategory: (categoryId: string) => void;
  onSelectTrash: () => void;
  onSelectRedirects: () => void;
}

/** Scoped Cmd+K command palette for Help Center authoring navigation and quick actions. */
export function HelpCenterCommandPalette(props: HelpCenterCommandPaletteProps) {
  const { t } = useTranslation("quills");
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  useKeyShortcuts({ "mod+k": () => setOpen((current) => !current) });

  const entries = useMemo<PaletteEntry[]>(() => {
    const actions: PaletteEntry[] = [
      ...(props.canCreate
        ? [
            {
              id: "action:new-article",
              label: t("team-help-center.newArticle"),
              run: props.onNewArticle,
            },
          ]
        : []),
      ...(props.canManage
        ? [
            {
              id: "action:new-category",
              label: t("team-help-center.categoryTree.newCategory"),
              run: props.onNewCategory,
            },
          ]
        : []),
      {
        id: "action:trash",
        label: t("team-help-center.categoryTree.trash"),
        run: props.onSelectTrash,
      },
      {
        id: "action:redirects",
        label: t("team-help-center.categoryTree.redirects"),
        run: props.onSelectRedirects,
      },
      ...props.categories.map((category) => ({
        id: `cat:${category.id}`,
        label: category.name,
        meta: t("team-help-center.redirects.category"),
        run: () => props.onSelectCategory(category.id),
      })),
      ...props.articles.map((article) => ({
        id: `art:${article.id}`,
        label: article.title,
        meta: article.category.name,
        run: () => props.onOpenArticle(article.id),
      })),
    ];
    const needle = query.trim().toLowerCase();
    if (!needle) return actions.slice(0, 25);
    return actions
      .filter(
        (entry) =>
          entry.label.toLowerCase().includes(needle) ||
          entry.meta?.toLowerCase().includes(needle),
      )
      .slice(0, 25);
  }, [props, query, t]);

  return (
    <CommandPalette
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
      label={t("team-help-center.palette.label")}
      chip={t("team-help-center.nav")}
      placeholder={t("team-help-center.palette.placeholder")}
      query={query}
      onQueryChange={setQuery}
      items={entries}
      getKey={(item) => item.id}
      renderItem={(item) => (
        <div className="flex items-center justify-between gap-2 text-sm">
          <span className="truncate">{item.label}</span>
          {item.meta ? (
            <span className="shrink-0 text-xs text-muted-foreground">
              {item.meta}
            </span>
          ) : null}
        </div>
      )}
      onSelect={(item) => {
        setOpen(false);
        setQuery("");
        item.run();
      }}
    />
  );
}
