import { Search, Zap } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useApplyMacro } from "../../hooks/team/use-apply-macro";
import { useListMacros } from "../../hooks/team/use-list-macros";
import { resolveEmptyEmailVariable } from "./macro-helpers";
import type { Macro } from "./macro-types";
import { useTeamRuntime } from "../../team/runtime";
import {
  Badge,
  Button,
  Input,
  Popover,
  PopoverPopup,
  PopoverTitle,
  PopoverTrigger,
  Spinner,
  toast,
} from "../../ui/upstream";

export interface MacroPickerButtonProps {
  workspaceId: string;
  conversationId: string;
  visitorEmail?: string | null;
  onInsertBody: (body: string, applied: string[]) => void;
  surface?: "support" | "feedback";
  disabled?: boolean;
}

function MacroPickerList({
  items,
  loading,
  pending,
  onSelect,
}: {
  items: readonly Macro[];
  loading: boolean;
  pending: boolean;
  onSelect: (macro: Macro) => void;
}) {
  const { t } = useTranslation("quills");
  if (loading) {
    return (
      <div className="flex justify-center py-4">
        <Spinner />
      </div>
    );
  }
  if (items.length === 0) {
    return (
      <p className="py-4 text-center text-xs text-muted-foreground">
        {t("support-ops.macros.picker.empty")}
      </p>
    );
  }
  return (
    <>
      {items.map((macro) => (
        <button
          key={macro.id}
          type="button"
          disabled={pending}
          onClick={() => onSelect(macro)}
          className="flex w-full flex-col items-start gap-1 rounded-md px-2.5 py-2 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div className="flex w-full items-center justify-between gap-2">
            <span className="truncate text-sm font-medium">{macro.name}</span>
            {macro.actions.length > 0 ? (
              <Badge variant="secondary" size="sm">
                {t("support-ops.macros.actionCount", {
                  count: macro.actions.length,
                })}
              </Badge>
            ) : null}
          </div>
          <span className="line-clamp-2 text-xs text-muted-foreground">
            {macro.body}
          </span>
        </button>
      ))}
    </>
  );
}

/** Reusable inbox composer button that applies a workspace macro to the active conversation. */
export function MacroPickerButton({
  workspaceId,
  conversationId,
  visitorEmail,
  onInsertBody,
  surface = "support",
  disabled = false,
}: MacroPickerButtonProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const macrosQuery = useListMacros(
    { param: { workspaceId: open ? workspaceId : "" }, query: { surface } },
    team.viewer,
  );
  const applyMutation = useApplyMacro(team.viewer);

  const filtered = useMemo(() => {
    const items = macrosQuery.data?.items ?? [];
    const term = search.trim().toLowerCase();
    if (!term) return items;
    return items.filter(
      (item) =>
        item.name.toLowerCase().includes(term) ||
        item.body.toLowerCase().includes(term),
    );
  }, [macrosQuery.data?.items, search]);

  const handleSelect = async (macro: Macro) => {
    try {
      const result = await applyMutation.mutateAsync({
        param: { workspaceId, macroId: macro.id },
        json: { conversationId },
      });
      const resolvedBody = resolveEmptyEmailVariable(
        macro.body,
        result.body,
        t("support-ops.macros.picker.emailFallback"),
        visitorEmail,
      );
      onInsertBody(resolvedBody, result.applied);
      setOpen(false);
      setSearch("");
      toast.success(
        result.applied.length
          ? t("support-ops.macros.picker.appliedWithActions", {
              name: macro.name,
              actions: result.applied.join(", "),
            })
          : t("support-ops.macros.picker.applied", { name: macro.name }),
      );
    } catch {
      toast.error(t("support-ops.macros.picker.applyFailed"));
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={disabled || applyMutation.isPending}
          />
        }
      >
        <Zap className="size-3.5" aria-hidden="true" />
        {t("support-ops.macros.picker.button")}
      </PopoverTrigger>
      <PopoverPopup className="w-80 space-y-2.5 p-3">
        <PopoverTitle className="text-sm font-medium">
          {t("support-ops.macros.picker.title")}
        </PopoverTitle>
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-2 left-2.5 size-3.5 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            size="sm"
            value={search}
            placeholder={t("support-ops.macros.picker.searchPlaceholder")}
            aria-label={t("support-ops.macros.picker.searchPlaceholder")}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8"
          />
        </div>
        <div className="max-h-64 space-y-1 overflow-y-auto">
          <MacroPickerList
            items={filtered}
            loading={macrosQuery.isPending}
            pending={applyMutation.isPending}
            onSelect={(macro) => void handleSelect(macro)}
          />
        </div>
      </PopoverPopup>
    </Popover>
  );
}
