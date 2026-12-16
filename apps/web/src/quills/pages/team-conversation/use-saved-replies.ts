import { useQueryClient } from "@tanstack/react-query";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useState,
  type KeyboardEvent,
  type RefObject,
} from "react";
import { useTranslation } from "react-i18next";
import { listMacrosQuery } from "../../api/team/list-macros";
import { useApplyMacro } from "../../hooks/team/use-apply-macro";
import { useListMacros } from "../../hooks/team/use-list-macros";
import { useTeamRuntime } from "../../team/runtime";
import type { Macro } from "../settings-conversations-macros/macro-types";
import { useMacroActionOptions } from "../settings-conversations-macros/use-macro-action-options";

type SlashRange = { start: number; end: number; query: string };
type Choice = Macro | { name: string; marker: string };
interface Options {
  input: RefObject<HTMLTextAreaElement | null>;
  enabled: boolean;
  insert: (text: string, start?: number, end?: number, offset?: number) => void;
}

function slashRange(text: string, caret: number): SlashRange | null {
  const match = /(?:^|\s)\/([^\s/]*)$/.exec(text.slice(0, caret));
  if (!match) return null;
  return { start: caret - match[1].length - 1, end: caret, query: match[1] };
}

function useSlashNavigation(
  range: SlashRange | null,
  choices: Choice[],
  choose: (item: Choice) => void,
  close: () => void,
) {
  const listId = useId();
  const [index, setIndex] = useState(0);
  const active = index < choices.length ? index : 0;
  useEffect(() => setIndex(0), [range]);

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.nativeEvent.isComposing || event.shiftKey) return;
    const key = event.key;
    if (!["Escape", "Enter", "ArrowDown", "ArrowUp"].includes(key)) return;
    event.preventDefault();
    event.stopPropagation();
    if (key === "Escape") return close();
    if (!choices.length) return;
    if (key === "Enter") return choose(choices[active]);
    const step = key === "ArrowDown" ? 1 : -1;
    setIndex((active + step + choices.length) % choices.length);
  }

  if (!range) return {};
  return {
    slash: { listId, choices, active, setIndex },
    inputProps: {
      "aria-controls": choices.length ? listId : undefined,
      "aria-autocomplete": "list" as const,
      "aria-activedescendant": choices.length
        ? listId + "-" + active
        : undefined,
      onSelect: ({ currentTarget }: { currentTarget: HTMLTextAreaElement }) => {
        if (
          currentTarget.selectionStart !== range.end ||
          currentTarget.selectionEnd !== range.end
        )
          close();
      },
      onKeyDown,
    },
  };
}

function hasPreviewedActions(
  items: readonly Macro[] | undefined,
  selected: Macro,
) {
  const current = items?.find((item) => item.id === selected.id);
  return (
    current &&
    JSON.stringify(current.actions) === JSON.stringify(selected.actions)
  );
}

function useMacroLibrary(term: string | undefined, selected: Macro | null) {
  const { t } = useTranslation("quills");
  const { workspaceId, viewer } = useTeamRuntime();
  const query = useListMacros(
    {
      param: { workspaceId: term !== undefined || selected ? workspaceId : "" },
      query: { surface: "support" },
    },
    viewer,
  );
  const items = query.error ? undefined : query.data?.items;
  const options = useMacroActionOptions(workspaceId, items ?? []);
  const macros = useMemo(() => {
    if (!items || term === undefined) return [];
    const lower = term.toLowerCase();
    return items.filter((item) => item.name.toLowerCase().includes(lower));
  }, [items, term]);
  const formats = [
    { name: t("support-ops.macros.picker.bold"), marker: "**" },
    { name: t("support-ops.macros.picker.italic"), marker: "_" },
    { name: t("support-ops.macros.picker.code"), marker: "`" },
  ].filter(
    (item) =>
      term !== undefined &&
      item.name.toLowerCase().includes(term.toLowerCase()),
  );
  const changed = Boolean(selected && !hasPreviewedActions(items, selected));
  return {
    query,
    options,
    macros,
    changed,
    choices: items ? [...macros, ...formats] : [],
  };
}

function useMacroApplication(selected: Macro | null) {
  const { t } = useTranslation("quills");
  const { workspaceId, viewer } = useTeamRuntime();
  const client = useQueryClient();
  const apply = useApplyMacro(viewer);
  const [notice, setNotice] = useState<string | null>(null);
  async function applyTo(conversationId: string) {
    if (!selected) return;
    // Recheck after the reply request. A teammate may have edited the previewed actions.
    const query = listMacrosQuery(
      { param: { workspaceId }, query: { surface: "support" } },
      viewer,
    );
    const current = client.getQueryState(query.queryKey);
    const latest =
      current?.isInvalidated || current?.fetchStatus === "fetching"
        ? await client.fetchQuery(query).catch(() => undefined)
        : current?.status === "success"
          ? current.data
          : undefined;
    if (!hasPreviewedActions(latest?.items, selected)) {
      setNotice(t("support-ops.macros.picker.changedDuringSend"));
      return;
    }
    apply.mutate(
      {
        param: { workspaceId, macroId: selected.id },
        json: { conversationId },
      },
      {
        onSuccess: (result) => {
          if (result.applied.length < selected.actions.length)
            setNotice(t("support-ops.macros.picker.partial"));
        },
      },
    );
  }
  return {
    applyTo,
    applying: apply.isPending,
    applyProblem: apply.error,
    notice: apply.error ? t("support-ops.macros.picker.applyFailed") : notice,
    clearNotice() {
      apply.reset();
      setNotice(null);
    },
  };
}

export function useSavedReplies({ input, enabled, insert }: Options) {
  const [range, setRange] = useState<SlashRange | null>(null);
  const [selection, setSelection] = useState<Macro | "changed" | null>(null);
  const [search, setSearch] = useState<string | null>(null);
  const selected = enabled && selection !== "changed" ? selection : null;
  const term = enabled ? (range?.query ?? search ?? undefined) : undefined;
  const { choices, changed, ...library } = useMacroLibrary(term, selected);
  const application = useMacroApplication(changed ? null : selected);
  const dismiss = () => setRange(null);
  const close = useCallback(() => {
    setSearch(null);
    setRange(null);
  }, []);
  const reset = useCallback(() => {
    close();
    setSelection(null);
  }, [close]);
  useEffect(() => {
    if (!enabled) reset();
    else if (changed) setSelection("changed");
  }, [enabled, changed, reset]);

  function choose(item: Choice) {
    if ("marker" in item) {
      const { marker } = item;
      insert(marker + marker, range?.start, range?.end, marker.length);
    } else {
      insert(item.body, range?.start, range?.end);
      setSelection(item);
    }
    close();
  }
  const active = enabled ? range : null;
  const navigation = useSlashNavigation(active, choices, choose, dismiss);
  return {
    ...library,
    ...navigation,
    ...application,
    dismissSlash: dismiss,
    retrySlash() {
      input.current?.focus();
      void library.query.refetch();
    },
    search,
    setSearch,
    close,
    choose,
    reset,
    clearSelection: () => setSelection(null),
    changed: changed || selection === "changed",
    selected: changed ? null : selected,
    change(value: string) {
      if (!value.trim()) setSelection(null);
      const caret = input.current?.selectionStart ?? value.length;
      setRange(enabled ? slashRange(value, caret) : null);
    },
  };
}
