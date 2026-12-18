import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import type { GetHelpCenterArticleResponse } from "../../api/team/get-help-center-article";
import type { PortalProblem } from "../../core/types";
import { useCreateHelpCenterArticle } from "../../hooks/team/use-create-help-center-article";
import { useDeleteHelpCenterArticle } from "../../hooks/team/use-delete-help-center-article";
import { useUpdateHelpCenterArticle } from "../../hooks/team/use-update-help-center-article";
import { useTeamRuntime } from "../../team/runtime";
import { toast } from "../../ui/upstream";
import {
  buildArticlePatch,
  validateArticleDraft,
  type ArticleDraft,
} from "./article-save";

export async function persistArticleDraft(input: {
  workspaceId: string;
  current: GetHelpCenterArticleResponse | null;
  draft: ArticleDraft;
  create: ReturnType<typeof useCreateHelpCenterArticle>;
  update: ReturnType<typeof useUpdateHelpCenterArticle>;
}) {
  if (!input.current) {
    return input.create.mutateAsync({
      param: { workspaceId: input.workspaceId },
      json: {
        title: input.draft.title.trim(),
        content: input.draft.content.trim(),
        slug: input.draft.slug.trim() || undefined,
        description: input.draft.description.trim() || null,
        categoryId: input.draft.categoryId || undefined,
      },
    });
  }
  const patch = buildArticlePatch(input.current, input.draft);
  if (!patch) return input.current;
  return input.update.mutateAsync({
    param: { workspaceId: input.workspaceId, articleId: input.current.id },
    json: patch,
  });
}

function useArticleSaveAction(input: {
  workspaceId: string;
  current: GetHelpCenterArticleResponse | null;
  draft: ArticleDraft;
  create: ReturnType<typeof useCreateHelpCenterArticle>;
  update: ReturnType<typeof useUpdateHelpCenterArticle>;
  setProblem: (problem: PortalProblem | null) => void;
  setValidationKey: (key: string | null) => void;
  onSynced: (article: GetHelpCenterArticleResponse, created: boolean) => void;
}) {
  const { t } = useTranslation("quills");
  return async (): Promise<GetHelpCenterArticleResponse | null> => {
    input.setProblem(null);
    const err = validateArticleDraft(input.draft);
    if (err) {
      input.setValidationKey(err.key);
      return null;
    }
    try {
      const saved = await persistArticleDraft({
        workspaceId: input.workspaceId,
        current: input.current,
        draft: input.draft,
        create: input.create,
        update: input.update,
      });
      input.onSynced(saved, !input.current);
      toast.success(t("team-help-center.editor.draftSaved"));
      return saved;
    } catch (error) {
      input.setProblem(error as PortalProblem);
      return null;
    }
  };
}

function useArticlePublishAction(input: {
  workspaceId: string;
  current: GetHelpCenterArticleResponse | null;
  dirty: boolean;
  saveDraft: () => Promise<GetHelpCenterArticleResponse | null>;
  update: ReturnType<typeof useUpdateHelpCenterArticle>;
  setProblem: (problem: PortalProblem | null) => void;
  onLoadedAt: (updatedAt: string) => void;
}) {
  const { t } = useTranslation("quills");
  return async (published: boolean) => {
    input.setProblem(null);
    const target = input.dirty ? await input.saveDraft() : input.current;
    if (!target) return;
    try {
      const updated = await input.update.mutateAsync({
        param: { workspaceId: input.workspaceId, articleId: target.id },
        json: { published },
      });
      input.onLoadedAt(updated.updatedAt);
      toast.success(
        t(
          published
            ? "team-help-center.articlePublished"
            : "team-help-center.articleUnpublished",
        ),
      );
    } catch (error) {
      input.setProblem(error as PortalProblem);
    }
  };
}

function useArticleDeleteAction(input: {
  workspaceId: string;
  current: GetHelpCenterArticleResponse | null;
  remove: ReturnType<typeof useDeleteHelpCenterArticle>;
  setProblem: (problem: PortalProblem | null) => void;
  onBack: () => void;
}) {
  const { t } = useTranslation("quills");
  return async () => {
    if (!input.current) return;
    input.setProblem(null);
    try {
      await input.remove.mutateAsync({
        param: { workspaceId: input.workspaceId, articleId: input.current.id },
      });
      toast.success(t("team-help-center.editor.articleDeleted"));
      input.onBack();
    } catch (error) {
      input.setProblem(error as PortalProblem);
    }
  };
}

export interface ArticleEditorActionsInput {
  workspaceId: string;
  current: GetHelpCenterArticleResponse | null;
  draft: ArticleDraft;
  dirty: boolean;
  onSynced: (article: GetHelpCenterArticleResponse, created: boolean) => void;
  onLoadedAt: (updatedAt: string) => void;
  onBack: () => void;
}

/** Coordinates save, publish/unpublish, and delete mutations for the Help Center article editor. */
export function useArticleEditorActions(input: ArticleEditorActionsInput) {
  const { viewer } = useTeamRuntime();
  const create = useCreateHelpCenterArticle(viewer);
  const update = useUpdateHelpCenterArticle(viewer);
  const remove = useDeleteHelpCenterArticle(viewer);
  const [problem, setProblem] = useState<PortalProblem | null>(null);
  const [validationKey, setValidationKey] = useState<string | null>(null);

  const saveDraft = useArticleSaveAction({
    workspaceId: input.workspaceId,
    current: input.current,
    draft: input.draft,
    create,
    update,
    setProblem,
    setValidationKey,
    onSynced: input.onSynced,
  });

  const setPublished = useArticlePublishAction({
    workspaceId: input.workspaceId,
    current: input.current,
    dirty: input.dirty,
    saveDraft,
    update,
    setProblem,
    onLoadedAt: input.onLoadedAt,
  });

  const deleteArticle = useArticleDeleteAction({
    workspaceId: input.workspaceId,
    current: input.current,
    remove,
    setProblem,
    onBack: input.onBack,
  });

  const resetErrors = useCallback(() => {
    setProblem(null);
    setValidationKey(null);
  }, []);

  return {
    problem,
    validationKey,
    clearValidation: () => setValidationKey(null),
    resetErrors,
    saving: create.isPending || update.isPending,
    deleting: remove.isPending,
    saveDraft,
    setPublished,
    deleteArticle,
  };
}
