import { Link } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, GripVertical, House, Undo2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { RowActionsMenu } from "../ui/upstream";
import { useTeamRuntime } from "./runtime";
import { teamHref } from "./team-href";
import type { usePinnedViews } from "./use-pinned-views";

export function PinnedViews({
  pins,
  onNavigate,
}: {
  pins?: ReturnType<typeof usePinnedViews>;
  onNavigate?: () => void;
}) {
  const { workspaceId } = useTeamRuntime();
  const { t } = useTranslation("quills");
  if (!pins) return null;
  const state = pins;
  if (pins.failed)
    return (
      <p role="alert" className="px-2 text-xs text-destructive">
        {t("team-conversations.saved.failed")}
      </p>
    );
  if (pins.loading)
    return (
      <p role="status" className="px-2 text-xs text-muted-foreground">
        {t("team-conversations.saved.loading")}
      </p>
    );
  if (!pins.items.length) return null;
  return (
    <nav
      aria-label={t("team-conversations.saved.pinned")}
      className="max-h-[30%] shrink-0 overflow-y-auto"
    >
      <h2 className="px-2 text-xs font-medium text-muted-foreground">
        {t("team-conversations.saved.pinned")}
      </h2>
      {pins.items.map(({ id, name, conversationCount }, index) => {
        const home = pins.home === id;
        return (
          <div
            key={id}
            className="flex items-center gap-1 rounded-md hover:bg-sidebar-accent"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              pins.move(
                event.dataTransfer.getData("application/x-quills-view"),
                index,
              );
            }}
          >
            <span
              draggable
              title={t("team-conversations.saved.move", { name })}
              className="cursor-grab text-muted-foreground"
              onDragStart={(event) => {
                event.dataTransfer.setData("application/x-quills-view", id);
                event.dataTransfer.effectAllowed = "move";
              }}
            >
              <GripVertical aria-hidden="true" className="size-3.5" />
            </span>
            <Link
              className="flex min-w-0 flex-1 items-center gap-1 py-1.5 text-sm aria-[current=page]:font-semibold"
              aria-label={t("team-conversations.saved.count", {
                name,
                count: conversationCount ?? 0,
              })}
              to={teamHref(workspaceId, "/conversations/all")}
              search={{ status: "any", savedView: id }}
              onClick={onNavigate}
            >
              {home && <House className="size-3" aria-hidden="true" />}
              <span className="flex-1 truncate">{name}</span>
              <span className="text-xs text-muted-foreground tabular-nums">
                {conversationCount}
              </span>
            </Link>
            <RowActionsMenu
              label={t("team-conversations.saved.pinOptions", { name })}
              actions={actions(index)}
            />
          </div>
        );
      })}
    </nav>
  );

  function actions(index: number) {
    const { id, name } = state.items[index]!;
    const home = state.home === id;
    return [
      {
        id: "home",
        label: home
          ? t("team-conversations.saved.reset")
          : t("team-conversations.saved.home", { name }),
        icon: home ? Undo2 : House,
        onSelect: () => state.choose(home ? null : id),
      },
      {
        id: "up",
        label: t("team-conversations.saved.up", { name }),
        icon: ArrowUp,
        disabled: index === 0,
        onSelect: () => state.move(id, index - 1),
      },
      {
        id: "down",
        label: t("team-conversations.saved.down", { name }),
        icon: ArrowDown,
        disabled: index === state.items.length - 1,
        onSelect: () => state.move(id, index + 1),
      },
    ];
  }
}
