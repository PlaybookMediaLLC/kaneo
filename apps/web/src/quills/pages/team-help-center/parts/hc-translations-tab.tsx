import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { ListHelpCenterArticleTranslationsResponse } from "../../../api/team/list-help-center-article-translations";
import type { SaveHelpCenterArticleTranslationRequest } from "../../../api/team/save-help-center-article-translation";
import { useDeleteHelpCenterArticleTranslation } from "../../../hooks/team/use-delete-help-center-article-translation";
import { useGetHelpCenterSettings } from "../../../hooks/team/use-get-help-center-settings";
import { useListHelpCenterArticleTranslations } from "../../../hooks/team/use-list-help-center-article-translations";
import { useListHelpCenterArticles } from "../../../hooks/team/use-list-help-center-articles";
import { useRequestArticleTranslation } from "../../../hooks/team/use-request-article-translation";
import { useSaveHelpCenterArticleTranslation } from "../../../hooks/team/use-save-help-center-article-translation";
import { useSetHelpCenterArticleTranslationStatus } from "../../../hooks/team/use-set-help-center-article-translation-status";
import { useTeamRuntime } from "../../../team/runtime";
import { TeamStateView } from "../../../team/team-state-view";
import { EmptyState } from "../../../ui/empty-state";
import {
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  toast,
} from "../../../ui/upstream";
import { HcTranslationEditor } from "./hc-translation-editor";

export interface HcTranslationsTabProps {
  workspaceId: string;
}

function findTranslation(
  data: ListHelpCenterArticleTranslationsResponse | undefined,
  locale: string,
) {
  return data?.translations.find((tr) => tr.locale === locale) ?? null;
}

function pickFirst(selected: string, fallback: string | undefined) {
  return selected || fallback || "";
}

function errorKey(
  err: unknown,
  fallback:
    | "content-admin.common.saveFailed"
    | "content-admin.common.actionFailed",
) {
  return (err as { kind?: string } | null)?.kind === "noAccess"
    ? "settings.saveDenied"
    : fallback;
}

type TranslationLocale =
  SaveHelpCenterArticleTranslationRequest["json"]["locale"];

function TranslationPickers({
  articleItems,
  localeItems,
  activeArticleId,
  activeLocale,
  onArticleChange,
  onLocaleChange,
}: {
  articleItems: Array<{ value: string; label: string }>;
  localeItems: Array<{ value: string; label: string }>;
  activeArticleId: string;
  activeLocale: string;
  onArticleChange: (value: string) => void;
  onLocaleChange: (value: string) => void;
}) {
  const { t } = useTranslation("quills");
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-1">
        <Label htmlFor="hc-tr-article">
          {t("content-admin.hc.translations.selectArticle")}
        </Label>
        <Select
          items={articleItems}
          value={activeArticleId}
          onValueChange={(v) => onArticleChange(v ?? "")}
        >
          <SelectTrigger id="hc-tr-article">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {articleItems.map((a) => (
              <SelectItem key={a.value} value={a.value}>
                {a.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1">
        <Label htmlFor="hc-tr-locale">
          {t("content-admin.hc.translations.selectLocale")}
        </Label>
        <Select
          items={localeItems}
          value={activeLocale}
          onValueChange={(v) => onLocaleChange(v ?? "")}
        >
          <SelectTrigger id="hc-tr-locale">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {localeItems.map((l) => (
              <SelectItem key={l.value} value={l.value}>
                {l.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

async function runTranslationTask(
  task: () => Promise<unknown>,
  t: (key: string) => string,
  successKey: string,
  fallbackKey:
    | "content-admin.common.saveFailed"
    | "content-admin.common.actionFailed",
) {
  try {
    await task();
    toast.success(t(successKey));
  } catch (err) {
    toast.error(t(errorKey(err, fallbackKey)));
  }
}

function useTranslationActions(
  workspaceId: string,
  articleId: string,
  locale: TranslationLocale,
) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();
  const saveTr = useSaveHelpCenterArticleTranslation(viewer);
  const setStatus = useSetHelpCenterArticleTranslationStatus(viewer);
  const deleteTr = useDeleteHelpCenterArticleTranslation(viewer);
  const autoTr = useRequestArticleTranslation(viewer);
  const param = { workspaceId, articleId };

  return {
    busy: saveTr.isPending || setStatus.isPending || deleteTr.isPending,
    aiBusy: autoTr.isPending,
    save: (
      values: Omit<SaveHelpCenterArticleTranslationRequest["json"], "locale">,
    ) =>
      runTranslationTask(
        () => saveTr.mutateAsync({ param, json: { locale, ...values } }),
        t,
        "content-admin.hc.translations.saved",
        "content-admin.common.saveFailed",
      ),
    setStatus: (status: "draft" | "published") =>
      runTranslationTask(
        () => setStatus.mutateAsync({ param, json: { locale, status } }),
        t,
        "content-admin.hc.translations.statusUpdated",
        "content-admin.common.saveFailed",
      ),
    remove: () =>
      runTranslationTask(
        () => deleteTr.mutateAsync({ param, query: { locale } }),
        t,
        "content-admin.hc.translations.deleted",
        "content-admin.common.actionFailed",
      ),
    autoTranslate: () =>
      runTranslationTask(
        () => autoTr.mutateAsync({ param, json: { locale } }),
        t,
        "content-admin.hc.translations.autoTranslateQueued",
        "content-admin.common.actionFailed",
      ),
  };
}

export function HcTranslationsTab({ workspaceId }: HcTranslationsTabProps) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();
  const [selectedArticleId, setSelectedArticleId] = useState("");
  const [selectedLocale, setSelectedLocale] = useState("");

  const articles = useListHelpCenterArticles(
    { param: { workspaceId }, query: { status: "all", limit: "100" } },
    viewer,
  );
  const settings = useGetHelpCenterSettings({ param: { workspaceId } }, viewer);
  const articleList = articles.data?.articles ?? [];
  const locales = settings.data?.locales.additional ?? [];
  const activeArticleId = pickFirst(selectedArticleId, articleList[0]?.id);
  const activeLocale = pickFirst(
    selectedLocale,
    locales[0],
  ) as TranslationLocale;

  const translations = useListHelpCenterArticleTranslations(
    { param: { workspaceId, articleId: activeArticleId } },
    viewer,
  );
  const actions = useTranslationActions(
    workspaceId,
    activeArticleId,
    activeLocale,
  );
  const current = findTranslation(translations.data, activeLocale);
  const empty = !activeArticleId || !activeLocale;

  return (
    <TeamStateView
      loading={articles.isLoading || settings.isLoading}
      problem={articles.error ?? settings.error ?? null}
      onRetry={() => {
        void articles.refetch();
        void settings.refetch();
      }}
    >
      {empty ? (
        <EmptyState
          title={t("content-admin.hc.translations.emptyTitle")}
          description={t("content-admin.hc.translations.emptyDescription")}
        />
      ) : (
        <div className="flex flex-col gap-4">
          <TranslationPickers
            articleItems={articleList.map((a) => ({
              value: a.id,
              label: a.title,
            }))}
            localeItems={locales.map((code) => ({ value: code, label: code }))}
            activeArticleId={activeArticleId}
            activeLocale={activeLocale}
            onArticleChange={setSelectedArticleId}
            onLocaleChange={setSelectedLocale}
          />
          <HcTranslationEditor
            key={`${activeArticleId}:${activeLocale}:${current?.updatedAt ?? "none"}`}
            locale={activeLocale}
            translation={current}
            busy={actions.busy}
            aiBusy={actions.aiBusy}
            onSave={actions.save}
            onStatusChange={actions.setStatus}
            onDelete={actions.remove}
            onAutoTranslate={actions.autoTranslate}
          />
        </div>
      )}
    </TeamStateView>
  );
}
