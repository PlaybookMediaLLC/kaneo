import { ListFilter, Pencil, Pin, PinOff, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { UpdateConversationViewRequest } from "../../api/team/update-conversation-view";
import type { PortalProblem } from "../../core/types";
import { useUpdateConversationView } from "../../hooks/team/use-update-conversation-view";
import { useDeleteConversationView } from "../../hooks/team/use-delete-conversation-view";
import { usePinConversationView } from "../../hooks/team/use-pin-conversation-view";
import { useUnpinConversationView } from "../../hooks/team/use-unpin-conversation-view";
import { useTeamRuntime } from "../../team/runtime";
import {
  ConfirmDialog,
  Dialog,
  DialogPopup,
  DialogTitle,
  RowActionsMenu,
  type RowAction,
} from "../../ui/upstream";
import type { SavedView, Teammate } from "./conversation-list";
import { SaveViewForm } from "./save-view-form";
import { SavedFilterForm } from "./saved-filter-form";

interface SavedViewMenuProps {
  view: SavedView;
  people: readonly Teammate[];
  isCreator?: boolean;
  onDeleted: () => void;
}

export function SavedViewMenu({
  view,
  people,
  isCreator = false,
  onDeleted,
}: SavedViewMenuProps) {
  const { t } = useTranslation("quills");
  const { viewer, workspaceId, permissions } = useTeamRuntime();
  const [mode, setMode] = useState<"name" | "filters" | "delete" | null>(null);
  const update = useUpdateConversationView(viewer);
  const remove = useDeleteConversationView(viewer);
  const pin = usePinConversationView(viewer);
  const unpin = useUnpinConversationView(viewer);
  const toggle = view.isPinned ? unpin : pin;
  const param = { workspaceId, viewId: view.id };

  const rename = t("team-conversations.saved.rename");
  const filters = t("team-conversations.saved.filters");
  const del = t("team-conversations.saved.delete");
  const problem = (
    <span role="alert" className="text-sm text-destructive">
      {t("team-conversations.problem.failed")}
    </span>
  );
  function buildActions() {
    const actions: RowAction[] = [];
    if (permissions.update)
      actions.push(
        {
          id: "rename",
          label: rename,
          icon: Pencil,
          onSelect: () => setMode("name"),
        },
        {
          id: "filters",
          label: filters,
          icon: ListFilter,
          onSelect: () => setMode("filters"),
        },
        {
          id: "pin",
          label: view.isPinned
            ? t("team-conversations.saved.unpin")
            : t("team-conversations.saved.pin"),
          icon: view.isPinned ? PinOff : Pin,
          disabled: toggle.isPending,
          onSelect: () => toggle.mutate({ param }),
        },
      );
    if (permissions.delete)
      actions.push({
        id: "delete",
        label: del,
        icon: Trash2,
        destructive: true,
        onSelect: () => {
          remove.reset();
          setMode("delete");
        },
      });
    return actions;
  }
  const actions = buildActions();
  if (!actions.length) return null;
  async function save(json: UpdateConversationViewRequest["json"]) {
    try {
      await update.mutateAsync({ param, json });
      setMode(null);
    } catch (error) {
      return error as PortalProblem;
    }
  }
  return (
    <>
      <RowActionsMenu
        label={t("team-conversations.saved.actions", { name: view.name })}
        actions={actions}
      />
      {toggle.isError && problem}
      <Dialog
        open={permissions.update && (mode === "name" || mode === "filters")}
        onOpenChange={(open) => {
          if (!open && !update.isPending) setMode(null);
        }}
      >
        <DialogPopup className="max-h-[90dvh] gap-4 overflow-auto p-6">
          <DialogTitle>{mode === "name" ? rename : filters}</DialogTitle>
          {mode === "name" && (
            <SaveViewForm
              initial={view}
              allowSharing={isCreator}
              onSubmit={save}
            />
          )}
          {mode === "filters" && (
            <SavedFilterForm view={view} people={people} save={save} />
          )}
        </DialogPopup>
      </Dialog>
      <ConfirmDialog
        open={permissions.delete && mode === "delete"}
        onOpenChange={(open) => {
          if (!open && !remove.isPending) setMode(null);
        }}
        title={t("team-conversations.saved.confirm", { name: view.name })}
        description={
          view.isShared
            ? t("team-conversations.saved.sharedDelete")
            : t("team-conversations.saved.privateDelete")
        }
        confirmLabel={del}
        pending={remove.isPending}
        onConfirm={() => remove.mutate({ param }, { onSuccess: onDeleted })}
      >
        {remove.isError && problem}
      </ConfirmDialog>
    </>
  );
}
