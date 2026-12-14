import { Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, ConfirmDialog } from "../../../ui/upstream";

export interface TranslationActionBarProps {
  localeLabel: string;
  hasTranslation: boolean;
  isPublished: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  busy: boolean;
  onSave: () => Promise<void>;
  onTogglePublish: () => Promise<void>;
  onDelete: () => Promise<void>;
}

/** Footer bar for saving, publishing/unpublishing, and deleting an article translation. */
export function TranslationActionBar(props: TranslationActionBarProps) {
  const { t } = useTranslation("quills");
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!props.canUpdate && !props.canDelete) return null;
  const showToggle = props.canUpdate && props.hasTranslation;
  const showDelete = props.canDelete && props.hasTranslation;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
        <div className="flex flex-wrap gap-2">
          {props.canUpdate ? (
            <Button
              size="sm"
              loading={props.busy}
              onClick={() => void props.onSave()}
            >
              {t("team-help-center.translations.save")}
            </Button>
          ) : null}
          {showToggle ? (
            <Button
              size="sm"
              variant={props.isPublished ? "outline" : "secondary"}
              loading={props.busy}
              onClick={() => void props.onTogglePublish()}
            >
              {t(
                props.isPublished
                  ? "team-help-center.translations.unpublish"
                  : "team-help-center.translations.publish",
              )}
            </Button>
          ) : null}
        </div>
        {showDelete ? (
          <Button
            size="sm"
            variant="ghost"
            className="text-destructive"
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 aria-hidden="true" />
            {t("team-help-center.actions.delete")}
          </Button>
        ) : null}
      </div>
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={t("team-help-center.translations.deleteTitle")}
        description={t("team-help-center.translations.deleteDescription", {
          locale: props.localeLabel,
        })}
        confirmLabel={t("team-help-center.actions.delete")}
        destructive
        pending={props.busy}
        onConfirm={async () => {
          await props.onDelete();
          setConfirmDelete(false);
        }}
      />
    </>
  );
}
