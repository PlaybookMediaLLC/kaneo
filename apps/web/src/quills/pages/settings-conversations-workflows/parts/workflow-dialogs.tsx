import { useTranslation } from "react-i18next";
import { ConfirmDialog } from "../../../ui/upstream";
import type {
  AutomationWorkflow,
  WorkflowTriggerType,
} from "../workflow-api-types";
import { WorkflowCreateDialog } from "../workflow-create-dialog";

export interface WorkflowDialogsProps {
  createOpen: boolean;
  deleting: AutomationWorkflow | null;
  creating: boolean;
  deletingPending: boolean;
  onCreateOpenChange: (open: boolean) => void;
  onCloseDelete: () => void;
  onCreate: (payload: {
    name: string;
    triggerType: WorkflowTriggerType;
  }) => Promise<void>;
  onConfirmDelete: () => Promise<void>;
}

export function WorkflowDialogs({
  createOpen,
  deleting,
  creating,
  deletingPending,
  onCreateOpenChange,
  onCloseDelete,
  onCreate,
  onConfirmDelete,
}: WorkflowDialogsProps) {
  const { t } = useTranslation("quills");
  return (
    <>
      <WorkflowCreateDialog
        open={createOpen}
        saving={creating}
        onOpenChange={onCreateOpenChange}
        onSubmit={onCreate}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) onCloseDelete();
        }}
        title={t("support-ops.workflows.deleteTitle")}
        description={t("support-ops.workflows.deleteDescription", {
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
