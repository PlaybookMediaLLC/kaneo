import { useTranslation } from "react-i18next";
import type { PortalProblem } from "../../../core/types";
import { TeamStateView } from "../../../team/team-state-view";
import { ConfirmDialog } from "../../../ui/upstream";
import type { MacroActionOptions } from "../macro-action-row";
import {
  MacroEditorDialog,
  type MacroFormPayload,
} from "../macro-editor-dialog";
import type { Macro } from "../macro-types";

export interface MacroDialogsProps {
  editorOpen: boolean;
  problem?: PortalProblem | null;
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
  problem,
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
        problem={problem}
        macro={editing}
        options={options}
        saving={saving}
        onOpenChange={onEditorOpenChange}
        onSubmit={onSubmit}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open && !deletingPending) onCloseDelete();
        }}
        title={t("support-ops.macros.deleteTitle")}
        description={t("support-ops.macros.deleteDescription", {
          name: deleting?.name ?? "",
        })}
        confirmLabel={t("support-ops.common.delete")}
        pendingLabel={t("support-ops.common.deleting")}
        pending={deletingPending}
        onConfirm={() => void onConfirmDelete()}
      >
        {problem ? (
          <TeamStateView problem={problem}>{null}</TeamStateView>
        ) : null}
      </ConfirmDialog>
    </>
  );
}
