import { ChevronLeft, ExternalLink, Languages, Save } from "lucide-react";
import { useTranslation } from "react-i18next";
import { relativeTime } from "../../../core/relative-time";
import { IconButton } from "../../../ui/inbox/icon-button";
import {
  Button,
  StatusBadge,
  Tabs,
  TabsList,
  TabsTab,
} from "../../../ui/upstream";

export interface ArticleEditorHeaderProps {
  title: string;
  status: "draft" | "scheduled" | "published";
  isNew: boolean;
  tab: "content" | "translations";
  dirty: boolean;
  saving: boolean;
  updatedAt: string | null;
  canEdit: boolean;
  publicUrl: string | null;
  onBack: () => void;
  onTabChange: (tab: "content" | "translations") => void;
  onSaveDraft: () => void;
  onTogglePublish: () => void;
}

const statusToneMap = {
  published: "success",
  scheduled: "warning",
  draft: "neutral",
} as const;

const statusLabelMap = {
  published: "team-help-center.status.published",
  scheduled: "team-help-center.status.scheduled",
  draft: "team-help-center.status.draft",
} as const;

/** Focus-mode top bar for the Help Center article editor with Content/Translations tabs, Save, and Publish. */
export function ArticleEditorHeader(props: ArticleEditorHeaderProps) {
  const { t, i18n } = useTranslation("quills");
  const isPublished = props.status === "published";

  return (
    <header className="flex min-h-12 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-1.5">
      <div className="flex min-w-0 items-center gap-2">
        <IconButton
          label={t("team-help-center.editor.back")}
          onClick={props.onBack}
        >
          <ChevronLeft aria-hidden="true" />
        </IconButton>
        <span className="max-w-56 truncate text-sm font-medium">
          {props.title || t("team-help-center.editor.untitled")}
        </span>
        <StatusBadge tone={statusToneMap[props.status]}>
          {t(statusLabelMap[props.status])}
        </StatusBadge>
        {props.updatedAt ? (
          <span className="hidden text-xs text-muted-foreground lg:inline">
            {t("team-help-center.editor.updatedAt", {
              time: relativeTime(props.updatedAt, i18n.language),
            })}
          </span>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {!props.isNew ? (
          <Tabs
            value={props.tab}
            onValueChange={(next) =>
              props.onTabChange(next as "content" | "translations")
            }
          >
            <TabsList>
              <TabsTab value="content">
                {t("team-help-center.editor.contentTab")}
              </TabsTab>
              <TabsTab value="translations">
                <Languages aria-hidden="true" className="size-3.5" />
                {t("team-help-center.editor.translationsTab")}
              </TabsTab>
            </TabsList>
          </Tabs>
        ) : null}

        {props.publicUrl ? (
          <Button
            size="sm"
            variant="ghost"
            render={<a href={props.publicUrl} target="_blank" rel="noopener" />}
          >
            <ExternalLink aria-hidden="true" />
            <span className="max-md:sr-only">
              {t("team-help-center.viewOnHelpCenter")}
            </span>
          </Button>
        ) : null}

        {props.canEdit && props.tab === "content" ? (
          <>
            <Button
              size="sm"
              variant="outline"
              loading={props.saving}
              disabled={!props.dirty && !props.isNew}
              onClick={props.onSaveDraft}
            >
              <Save aria-hidden="true" />
              {t("team-help-center.editor.saveDraft")}
            </Button>
            {!props.isNew ? (
              <Button
                size="sm"
                variant={isPublished ? "outline" : "default"}
                loading={props.saving}
                onClick={props.onTogglePublish}
              >
                {t(
                  isPublished
                    ? "team-help-center.actions.unpublish"
                    : "team-help-center.actions.publish",
                )}
              </Button>
            ) : null}
          </>
        ) : null}
      </div>
    </header>
  );
}
