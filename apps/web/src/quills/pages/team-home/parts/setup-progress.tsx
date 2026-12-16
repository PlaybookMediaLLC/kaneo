import { ChevronDown, MoreHorizontal } from "lucide-react";
import { useTranslation } from "react-i18next";
import { IconButton } from "../../../ui/inbox/icon-button";
import { Menu, MenuItem, MenuPopup, MenuTrigger } from "../../../ui/upstream";

export function SetupProgress({
  total,
  done,
  collapsed,
  toggle,
  dismiss,
}: {
  total: number;
  done: number;
  collapsed: boolean;
  toggle: () => void;
  dismiss: () => void;
}) {
  const { t } = useTranslation("quills");
  const progress = Math.round((done * 100) / total);
  return (
    <>
      <div className="flex items-center gap-2">
        <h2
          id="team-setup-checklist"
          className="min-w-0 flex-1 text-[14px] font-medium"
        >
          <button
            type="button"
            className="flex items-center gap-1 text-start"
            aria-expanded={!collapsed}
            onClick={toggle}
          >
            <ChevronDown
              aria-hidden
              className={collapsed ? "size-4 -rotate-90" : "size-4"}
            />
            {t("team.setup.title")}
          </button>
        </h2>
        <span className="text-[12px] text-muted-foreground tabular-nums">
          {progress}%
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
      <progress
        className="desk-progress w-full"
        max={total}
        value={done}
        aria-label={t("team.setup.title")}
      />
    </>
  );
}
