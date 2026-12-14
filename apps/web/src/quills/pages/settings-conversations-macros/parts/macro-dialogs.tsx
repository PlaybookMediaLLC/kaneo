import { useTranslation } from "react-i18next";
import { ConfirmDialog } from "../../../ui/upstream";
import type { MacroActionOptions } from "../macro-action-row";
import {
  MacroEditorDialog,
  type MacroFormPayload,
} from "../macro-editor-dialog";
import type { Macro } from "../macro-types";

export interface MacroDialogsProps {
  editorOpen: boolean;
  editing: Macro | null;
  deleting: Macro | null;
  options: MacroActionOptions;
  saving: boolean;
  deletingPending: boolean;
  onEditorOpenChange: (open: boolean) => void;
  onCloseDelete: () => void;
  onSubmit: (payload: MacroFormPayload) => Promise<void>;
  onConfirmDelete: () => Promise<void>;
}

export function MacroDialogs({
  editorOpen,
  editing,
  deleting,
  options,
  saving,
  deletingPending,
  onEditorOpenChange,
  onCloseDelete,
  onSubmit,
  onConfirmDelete,
}: MacroDialogsProps) {
  const { t } = useTranslation("quills");
  return (
    <>
      <MacroEditorDialog
        open={editorOpen}
        macro={editing}
        options={options}
        saving={saving}
        onOpenChange={onEditorOpenChange}
        onSubmit={onSubmit}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) onCloseDelete();
        }}
        title={t("support-ops.macros.deleteTitle")}
        description={t("support-ops.macros.deleteDescription", {
          name: deleting?.name ?? "",
        })}
        confirmLabel={t("support-ops.common.delete")}
        pendingLabel={t("support-ops.common.deleting")}
        pending={deletingPending}
        onConfirm={() => void onConfirmDelete()}
      />
    </>
  );
}
