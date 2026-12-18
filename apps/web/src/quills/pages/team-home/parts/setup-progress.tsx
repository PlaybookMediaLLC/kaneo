import { ChevronDown, MoreHorizontal } from "lucide-react";
import { useTranslation } from "react-i18next";
import { IconButton } from "../../../ui/inbox/icon-button";
import {
  Button,
  Menu,
  MenuItem,
  MenuPopup,
  MenuTrigger,
  Progress,
  ProgressIndicator,
  ProgressTrack,
} from "../../../ui/upstream";

export interface SetupProgressProps {
  total: number;
  done: number;
  collapsed: boolean;
  toggle: () => void;
  dismiss: () => void;
}

export function SetupProgress({
  total,
  done,
  collapsed,
  toggle,
  dismiss,
}: SetupProgressProps) {
  const { t, i18n } = useTranslation("quills");
  const progress = Math.round((done * 100) / total);
  return (
    <>
      <div className="flex items-center gap-2">
        <h2
          id="team-setup-checklist"
          className="min-w-0 flex-1 text-sm font-medium"
        >
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="-ms-1.5 h-auto px-1.5 py-0.5 text-sm font-medium"
            aria-expanded={!collapsed}
            onClick={toggle}
          >
            <ChevronDown
              aria-hidden
              className={collapsed ? "size-4 -rotate-90" : "size-4"}
            />
            {t("team.setup.title")}
          </Button>
        </h2>
        <span className="text-xs text-muted-foreground tabular-nums">
          {new Intl.NumberFormat(i18n.language, { style: "percent" }).format(
            progress / 100,
          )}
          <span className="sr-only">
            {t("team.setup.progress", { done: done, total: total })}
          </span>
        </span>
        <Menu>
          <MenuTrigger
            render={
              <IconButton label={t("team.setup.actions")} size="icon-xs">
                <MoreHorizontal aria-hidden />
              </IconButton>
            }
          />
          <MenuPopup align="end">
            <MenuItem onClick={dismiss}>{t("team.setup.dismiss")}</MenuItem>
          </MenuPopup>
        </Menu>
      </div>
      <Progress max={total} value={done} aria-label={t("team.setup.title")}>
        <ProgressTrack className="h-1 bg-muted">
          <ProgressIndicator className="rounded-full bg-foreground/70" />
        </ProgressTrack>
      </Progress>
    </>
  );
}
