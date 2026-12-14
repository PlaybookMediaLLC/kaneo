import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useTeamRuntime } from "../../../team/runtime";
import { toast } from "../../../ui/upstream";
import {
  useHcArticleActions,
  useHcArticlesQueries,
  type CategorySaveInput,
} from "../hc-articles-state";
import type { HelpCenterCategoryItem } from "../hc-category-tree";
import {
  HcArticleEditor,
  type ArticleEditorPayload,
} from "./hc-article-editor";
import { HcArticleList, type ArticleStatusFilter } from "./hc-article-list";
import { HcCategoryDialog } from "./hc-category-dialog";
import { HcCategorySidebar } from "./hc-category-sidebar";

export interface HcArticlesTabProps {
  workspaceId: string;
}

export function HcArticlesTab({ workspaceId }: HcArticlesTabProps) {
  const { t } = useTranslation("quills");
  const { permissions } = useTeamRuntime();
  const [selectedCat, setSelectedCat] = useState<string | null>(null);
  const [status, setStatus] = useState<ArticleStatusFilter>("all");
  const [search, setSearch] = useState("");
  const [catTrash, setCatTrash] = useState(false);
  const [artTrash, setArtTrash] = useState(false);
  const [catDialog, setCatDialog] = useState<{
    open: boolean;
    editing: HelpCenterCategoryItem | null;
  }>({ open: false, editing: null });
  const [editor, setEditor] = useState<{
    open: boolean;
    articleId: string | null;
  }>({ open: false, articleId: null });
  const { catList, articles, editingArticle } = useHcArticlesQueries({
    workspaceId,
    selectedCat,
    status,
    search,
    catTrash,
    artTrash,
    editorArticleId: editor.articleId,
  });
  const actions = useHcArticleActions(workspaceId);
  const editorReady =
    editor.open && (!editor.articleId || Boolean(editingArticle));

  const saveCategory = async (values: CategorySaveInput) => {
    try {
      await actions.saveCategory(catDialog.editing?.id ?? null, values);
      setCatDialog({ open: false, editing: null });
    } catch {
      toast.error(t("content-admin.common.saveFailed"));
    }
  };
  const saveArticle = async (payload: ArticleEditorPayload) => {
    try {
      await actions.saveArticle(editor.articleId, payload);
      setEditor({ open: false, articleId: null });
    } catch {
      toast.error(t("content-admin.common.saveFailed"));
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
      <HcCategorySidebar
        categories={catList}
        selectedCategoryId={selectedCat}
        showTrash={catTrash}
        canManage={permissions.manageSettings}
        onSelect={setSelectedCat}
        onToggleTrash={setCatTrash}
        onCreate={() => setCatDialog({ open: true, editing: null })}
        onEdit={(editing) => setCatDialog({ open: true, editing })}
        onDelete={actions.deleteCategory}
        onRestore={actions.restoreCategory}
        onMove={(id, dir) => actions.moveCategory(catList, id, dir)}
      />
      <HcArticleList
        articles={articles.data?.articles ?? []}
        loading={articles.isLoading}
        problem={articles.error ?? null}
        search={search}
        status={status}
        showTrash={artTrash}
        canCreate={permissions.create}
        onRetry={() => void articles.refetch()}
        onSearchChange={setSearch}
        onStatusChange={setStatus}
        onToggleTrash={setArtTrash}
        onCreate={() => setEditor({ open: true, articleId: null })}
        onEdit={(articleId) => setEditor({ open: true, articleId })}
        onDelete={actions.deleteArticle}
        onRestore={actions.restoreArticle}
      />
      {catDialog.open ? (
        <HcCategoryDialog
          key={catDialog.editing?.id ?? "new"}
          open
          editing={catDialog.editing}
          categories={catList}
          busy={actions.categoryBusy}
          onOpenChange={(open) => setCatDialog((prev) => ({ ...prev, open }))}
          onSave={saveCategory}
        />
      ) : null}
      {editorReady ? (
        <HcArticleEditor
          key={editor.articleId ?? "new"}
          open
          article={editingArticle}
          categories={catList}
          defaultCategoryId={selectedCat}
          busy={actions.articleBusy}
          onOpenChange={(open) => setEditor((prev) => ({ ...prev, open }))}
          onSave={saveArticle}
        />
      ) : null}
    </div>
  );
}
