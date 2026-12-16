import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { TeamStateView } from "../../../team/team-state-view";
import { cn } from "../../../ui/upstream";
import { MacroActionChips } from "../../settings-conversations-macros/macro-action-chips";
import type { useSavedReplies } from "../use-saved-replies";

export interface MacroSuggestionsProps {
  replies: ReturnType<typeof useSavedReplies>;
}
export function MacroSuggestions({ replies }: MacroSuggestionsProps) {
  const { t } = useTranslation("quills");
  const { slash, query, macros, choose, options } = replies;
  const activeId = replies.inputProps?.["aria-activedescendant"];
  useEffect(() => {
    if (activeId)
      document.getElementById(activeId)?.scrollIntoView?.({ block: "nearest" });
  }, [activeId]);
  if (!slash) return null;
  const { listId, active, setIndex, choices } = slash;
  return (
    <div
      className="absolute inset-x-0 bottom-full z-20 mb-1 overflow-hidden rounded-xl border bg-popover p-1 text-popover-foreground shadow-lg"
      role="presentation"
      onMouseDown={(event) => event.preventDefault()}
    >
      <p className="px-2 py-1.5 text-xs text-muted-foreground">
        {t("support-ops.macros.picker.lastOnly")}
      </p>
      <TeamStateView
        loading={query.isPending}
        problem={query.error}
        onRetry={replies.retrySlash}
      >
        {!macros.length ? (
          <p role="status" className="p-2 text-xs text-muted-foreground">
            {t("support-ops.macros.picker.empty")}
          </p>
        ) : null}
        <div
          id={listId}
          role="listbox"
          aria-label={t("support-ops.macros.picker.title")}
          className="max-h-[min(16rem,35dvh)] overflow-y-auto"
        >
          {choices.map((item, i) => (
            <button
              type="button"
              tabIndex={-1}
              role="option"
              aria-selected={i === active}
              id={listId + "-" + i}
              key={"id" in item ? item.id : item.marker}
              onPointerMove={() => setIndex(i)}
              onClick={() => choose(item)}
              className={cn(
                "flex w-full cursor-pointer items-center text-start justify-between gap-2 rounded-md px-2 py-1.5 text-sm",
                i === active && "bg-accent text-accent-foreground",
              )}
            >
              <span className="min-w-0">
                <span className="block truncate font-medium">{item.name}</span>
                {"body" in item ? (
                  <span className="line-clamp-2 text-xs break-words text-muted-foreground">
                    {item.body}
                  </span>
                ) : null}
              </span>
              {"actions" in item ? (
                <span className="max-w-1/2">
                  <MacroActionChips actions={item.actions} options={options} />
                </span>
              ) : null}
            </button>
          ))}
        </div>
      </TeamStateView>
    </div>
  );
}
