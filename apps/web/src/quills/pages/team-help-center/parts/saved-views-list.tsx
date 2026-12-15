import { BookmarkPlus, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../ui/upstream";
import type { HelpCenterSavedView } from "../help-center-views";

export interface SavedViewsListProps {
  views: readonly HelpCenterSavedView[];
  onApplyView: (view: HelpCenterSavedView) => void;
  onOpenSaveView: () => void;
  onRemoveView: (id: string) => void;
}

/** Saved Help Center filter views section rendered inside the Display options popover. */
export function SavedViewsList(props: SavedViewsListProps) {
  const { t } = useTranslation("quills");
  return (
    <div className="grid gap-2 border-t border-border pt-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-muted-foreground">
          {t("team-help-center.views.heading")}
        </p>
        <Button size="xs" variant="ghost" onClick={props.onOpenSaveView}>
          <BookmarkPlus aria-hidden="true" />
          {t("team-help-center.views.saveCurrent")}
        </Button>
      </div>
      {props.views.length ? (
        <div className="grid gap-1">
          {props.views.map((view) => (
            <div
              key={view.id}
              className="flex items-center justify-between gap-1"
            >
              <Button
                size="xs"
                variant="ghost"
                className="min-w-0 flex-1 justify-start truncate"
                onClick={() => props.onApplyView(view)}
              >
                {view.name}
              </Button>
              <Button
                size="xs"
                variant="ghost"
                aria-label={t("team-help-center.views.delete", {
                  name: view.name,
                })}
                onClick={() => props.onRemoveView(view.id)}
              >
                <Trash2 aria-hidden="true" className="size-3.5" />
              </Button>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          {t("team-help-center.views.empty")}
        </p>
      )}
    </div>
  );
}
