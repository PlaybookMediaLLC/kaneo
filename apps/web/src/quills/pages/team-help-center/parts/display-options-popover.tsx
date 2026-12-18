import { SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useKeyShortcuts } from "../../../ui/inbox/use-key-shortcuts";
import {
  Button,
  Kbd,
  Popover,
  PopoverPopup,
  PopoverTitle,
  PopoverTrigger,
} from "../../../ui/upstream";
import type {
  HelpCenterGroupBy,
  HelpCenterOrderBy,
} from "../help-center-search";
import type {
  HelpCenterDisplayPrefs,
  HelpCenterSavedView,
} from "../help-center-views";
import { SavedViewsList } from "./saved-views-list";

export interface DisplayOptionsPopoverProps {
  display: HelpCenterDisplayPrefs;
  onDisplayChange: (next: HelpCenterDisplayPrefs) => void;
  canManualOrder: boolean;
  views: readonly HelpCenterSavedView[];
  onApplyView: (view: HelpCenterSavedView) => void;
  onOpenSaveView: () => void;
  onRemoveView: (id: string) => void;
}

const groupEntries: readonly [HelpCenterGroupBy, string][] = [
  ["none", "team-help-center.display.group.none"],
  ["category", "team-help-center.display.group.category"],
  ["status", "team-help-center.display.group.status"],
];

const orderEntries: readonly [HelpCenterOrderBy, string][] = [
  ["updated", "team-help-center.display.order.updated"],
  ["views", "team-help-center.display.order.views"],
  ["newest", "team-help-center.display.order.newest"],
  ["oldest", "team-help-center.display.order.oldest"],
  ["manual", "team-help-center.display.order.manual"],
];

/** Display options popover (Shift+V) for grouping, ordering, and saved views. */
export function DisplayOptionsPopover(props: DisplayOptionsPopoverProps) {
  const { t } = useTranslation("quills");
  const [open, setOpen] = useState(false);
  useKeyShortcuts({ "shift+v": () => setOpen((current) => !current) });

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button variant="outline" size="sm" aria-keyshortcuts="Shift+V" />
        }
      >
        <SlidersHorizontal aria-hidden="true" />
        <span className="max-sm:sr-only">
          {t("team-help-center.display.button")}
        </span>
        <Kbd aria-hidden="true" tone="muted" className="hidden sm:inline-flex">
          {t("team-help-center.display.shortcut")}
        </Kbd>
      </PopoverTrigger>
      <PopoverPopup align="end" className="w-72">
        <div className="grid gap-4">
          <PopoverTitle className="text-sm font-medium">
            {t("team-help-center.display.title")}
          </PopoverTitle>
          <div className="grid gap-1.5">
            <p className="text-xs font-medium text-muted-foreground">
              {t("team-help-center.display.groupBy")}
            </p>
            <div className="flex flex-wrap gap-1">
              {groupEntries.map(([option, key]) => (
                <Button
                  key={option}
                  size="xs"
                  aria-pressed={props.display.groupBy === option}
                  variant={
                    props.display.groupBy === option ? "default" : "outline"
                  }
                  onClick={() =>
                    props.onDisplayChange({ ...props.display, groupBy: option })
                  }
                >
                  {t(key)}
                </Button>
              ))}
            </div>
          </div>
          <div className="grid gap-1.5">
            <p className="text-xs font-medium text-muted-foreground">
              {t("team-help-center.display.orderBy")}
            </p>
            <div className="flex flex-wrap gap-1">
              {orderEntries.map(([option, key]) => (
                <Button
                  key={option}
                  size="xs"
                  aria-pressed={props.display.orderBy === option}
                  disabled={option === "manual" && !props.canManualOrder}
                  variant={
                    props.display.orderBy === option ? "default" : "outline"
                  }
                  onClick={() =>
                    props.onDisplayChange({ ...props.display, orderBy: option })
                  }
                >
                  {t(key)}
                </Button>
              ))}
            </div>
          </div>
          <SavedViewsList
            views={props.views}
            onApplyView={(view) => {
              props.onApplyView(view);
              setOpen(false);
            }}
            onOpenSaveView={() => {
              setOpen(false);
              props.onOpenSaveView();
            }}
            onRemoveView={props.onRemoveView}
          />
        </div>
      </PopoverPopup>
    </Popover>
  );
}
