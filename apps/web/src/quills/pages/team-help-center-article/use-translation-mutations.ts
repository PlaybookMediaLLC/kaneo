import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { PortalProblem } from "../../core/types";
import { useDeleteHelpCenterArticleTranslation } from "../../hooks/team/use-delete-help-center-article-translation";
import { useRequestArticleTranslation } from "../../hooks/team/use-request-article-translation";
import { useSaveHelpCenterArticleTranslation } from "../../hooks/team/use-save-help-center-article-translation";
import { useSetHelpCenterArticleTranslationStatus } from "../../hooks/team/use-set-help-center-article-translation-status";
import { useTeamRuntime } from "../../team/runtime";
import { toast } from "../../ui/upstream";

type Runner = (work: () => Promise<void>) => Promise<void>;

function useTranslationLifecycleActions(input: {
  param: { workspaceId: string; articleId: string };
  run: Runner;
  onAiRequested: (locale: string, currentUpdatedAt: string | null) => void;
  onManualSaved: (locale: string) => void;
}) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();
  const setStatus = useSetHelpCenterArticleTranslationStatus(viewer);
  const remove = useDeleteHelpCenterArticleTranslation(viewer);
  const requestAi = useRequestArticleTranslation(viewer);

  return {
    busy: setStatus.isPending || remove.isPending || requestAi.isPending,
    setLocaleStatus: (
      locale: Parameters<typeof setStatus.mutateAsync>[0]["json"]["locale"],
      status: "draft" | "published",
    ) =>
      input.run(async () => {
        await setStatus.mutateAsync({
          param: input.param,
          json: { locale, status },
        });
        toast.success(
          t(
            status === "published"
              ? "team-help-center.translations.published"
              : "team-help-center.translations.unpublished",
          ),
        );
      }),
    requestLocaleAi: (
      locale: Parameters<typeof requestAi.mutateAsync>[0]["json"]["locale"],
      updatedAt: string | null,
    ) =>
      input.run(async () => {
        await requestAi.mutateAsync({ param: input.param, json: { locale } });
        input.onAiRequested(locale, updatedAt);
        toast.success(t("team-help-center.translations.aiRequested"));
      }),
    deleteLocale: (
      locale: Parameters<typeof remove.mutateAsync>[0]["query"]["locale"],
    ) =>
      input.run(async () => {
        await remove.mutateAsync({ param: input.param, query: { locale } });
        input.onManualSaved(locale);
        toast.success(t("team-help-center.translations.deleted"));
      }),
  };
}

/** Coordinates save, publish/unpublish, AI draft request, and delete mutations for article translations. */
export function useTranslationMutations(input: {
  workspaceId: string;
  articleId: string;
  onAiRequested: (locale: string, currentUpdatedAt: string | null) => void;
  onManualSaved: (locale: string) => void;
}) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();
  const [problem, setProblem] = useState<PortalProblem | null>(null);
  const save = useSaveHelpCenterArticleTranslation(viewer);
  const param = { workspaceId: input.workspaceId, articleId: input.articleId };

  const run: Runner = async (work) => {
    setProblem(null);
    try {
      await work();
    } catch (error) {
      setProblem(error as PortalProblem);
    }
  };

  const lifecycle = useTranslationLifecycleActions({
    param,
    run,
    onAiRequested: input.onAiRequested,
    onManualSaved: input.onManualSaved,
  });

  const saveLocale = (
    locale: Parameters<typeof save.mutateAsync>[0]["json"]["locale"],
    values: { title: string; description: string; content: string },
  ) =>
    run(async () => {
      await save.mutateAsync({
        param,
        json: {
          locale,
          title: values.title,
          description: values.description || null,
          content: values.content,
        },
      });
      input.onManualSaved(locale);
      toast.success(t("team-help-center.translations.saved"));
    });

  return {
    problem,
    clearProblem: () => setProblem(null),
    busy: save.isPending || lifecycle.busy,
    saveLocale,
    setLocaleStatus: lifecycle.setLocaleStatus,
    requestLocaleAi: lifecycle.requestLocaleAi,
    deleteLocale: lifecycle.deleteLocale,
  };
}
