import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  isHelpCenterLocale,
  languageName,
} from "../../../core/help-center-locales";
import type { PortalProblem } from "../../../core/types";
import { useDeleteHelpCenterCategoryTranslation } from "../../../hooks/team/use-delete-help-center-category-translation";
import { useListHelpCenterCategoryTranslations } from "../../../hooks/team/use-list-help-center-category-translations";
import { useSaveHelpCenterCategoryTranslation } from "../../../hooks/team/use-save-help-center-category-translation";
import { useTeamRuntime } from "../../../team/runtime";
import { TeamStateView } from "../../../team/team-state-view";
import { Badge, Button, toast } from "../../../ui/upstream";
import {
  CategoryTranslationForm,
  type CategoryTranslationValues,
} from "./category-translation-form";
import { HelpCenterActionProblem } from "./help-center-action-problem";

export interface CategoryTranslationsProps {
  workspaceId: string;
  categoryId: string;
  additionalLocales: readonly string[];
  canManage: boolean;
}

function useCategoryTranslationActions(
  workspaceId: string,
  categoryId: string,
) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();
  const [problem, setProblem] = useState<PortalProblem | null>(null);
  const param = { workspaceId, categoryId };
  const list = useListHelpCenterCategoryTranslations({ param }, viewer);
  const save = useSaveHelpCenterCategoryTranslation(viewer);
  const remove = useDeleteHelpCenterCategoryTranslation(viewer);

  const saveLocale = async (
    locale: Parameters<typeof save.mutateAsync>[0]["json"]["locale"],
    values: CategoryTranslationValues,
  ): Promise<PortalProblem | void> => {
    setProblem(null);
    try {
      await save.mutateAsync({
        param,
        json: {
          locale,
          name: values.name,
          description: values.description || null,
        },
      });
      toast.success(t("team-help-center.categoryTranslations.saved"));
    } catch (error) {
      return error as PortalProblem;
    }
  };

  const deleteLocale = (
    locale: Parameters<typeof remove.mutateAsync>[0]["query"]["locale"],
  ) => {
    setProblem(null);
    void remove.mutateAsync({ param, query: { locale } }).then(
      () => toast.success(t("team-help-center.categoryTranslations.deleted")),
      (error: PortalProblem) => setProblem(error),
    );
  };

  return {
    list,
    problem,
    clearProblem: () => setProblem(null),
    removing: remove.isPending,
    saveLocale,
    deleteLocale,
  };
}

/** Per-locale name and description translations for an existing Help Center category. */
export function CategoryTranslations({
  workspaceId,
  categoryId,
  additionalLocales,
  canManage,
}: CategoryTranslationsProps) {
  const { t, i18n } = useTranslation("quills");
  const [selected, setSelected] = useState(additionalLocales[0] ?? "");
  const actions = useCategoryTranslationActions(workspaceId, categoryId);

  if (!additionalLocales.length) {
    return (
      <p className="text-sm text-muted-foreground">
        {t("team-help-center.categoryTranslations.noLocales")}
      </p>
    );
  }

  const activeLocale = additionalLocales.includes(selected)
    ? selected
    : additionalLocales[0]!;
  const current = actions.list.data?.translations.find(
    (item) => item.locale === activeLocale,
  );
  const validLocale = isHelpCenterLocale(activeLocale) ? activeLocale : null;

  return (
    <TeamStateView
      loading={actions.list.isLoading}
      problem={actions.list.error}
      onRetry={() => void actions.list.refetch()}
    >
      <div className="grid gap-4">
        <div
          role="tablist"
          aria-label={t("team-help-center.categoryTranslations.locales")}
          className="flex flex-wrap gap-1.5"
        >
          {additionalLocales.map((code) => {
            const status = actions.list.data?.statuses.find(
              (s) => s.locale === code,
            )?.status;
            return (
              <Button
                key={code}
                role="tab"
                size="xs"
                aria-selected={code === activeLocale}
                variant={code === activeLocale ? "default" : "outline"}
                onClick={() => {
                  setSelected(code);
                  actions.clearProblem();
                }}
              >
                <span>{languageName(code, i18n.language)}</span>
                <Badge
                  variant="outline"
                  className={
                    code === activeLocale
                      ? "border-current/25 text-current"
                      : undefined
                  }
                >
                  {t(
                    status === "translated"
                      ? "team-help-center.status.translated"
                      : "team-help-center.status.untranslated",
                  )}
                </Badge>
              </Button>
            );
          })}
        </div>
        <HelpCenterActionProblem problem={actions.problem} />
        {canManage && validLocale ? (
          <CategoryTranslationForm
            key={`${categoryId}:${validLocale}:${current?.updatedAt ?? "none"}`}
            name={current?.name ?? ""}
            description={current?.description ?? ""}
            hasExisting={Boolean(current)}
            removing={actions.removing}
            onSubmit={(values) => actions.saveLocale(validLocale, values)}
            onDelete={() => actions.deleteLocale(validLocale)}
          />
        ) : (
          <div className="grid gap-1 text-sm">
            <p dir="auto" className="font-medium">
              {current?.name || t("team-help-center.status.untranslated")}
            </p>
            {current?.description ? (
              <p dir="auto" className="text-muted-foreground">
                {current.description}
              </p>
            ) : null}
          </div>
        )}
      </div>
    </TeamStateView>
  );
}
