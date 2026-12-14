import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import type { WorkflowTriggerType } from "../../api/team/automation-workflows";
import { PortalSelectContent } from "../../ui/portal-select-content";
import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
  Input,
  Label,
  Select,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../ui/upstream";
import { WORKFLOW_TRIGGERS } from "./workflow-types";

export interface WorkflowCreateDialogProps {
  open: boolean;
  saving: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (payload: {
    name: string;
    triggerType: WorkflowTriggerType;
  }) => Promise<void>;
}

export function WorkflowCreateDialog({
  open,
  saving,
  onOpenChange,
  onSubmit,
}: WorkflowCreateDialogProps) {
  const { t } = useTranslation("quills");
  const nameId = useId();
  const [name, setName] = useState("");
  const [triggerType, setTriggerType] =
    useState<WorkflowTriggerType>("message.created");

  useEffect(() => {
    if (!open) return;
    setName("");
    setTriggerType("message.created");
  }, [open]);

  const triggerItems = WORKFLOW_TRIGGERS.map((trigger) => ({
    value: trigger,
    label: t(`support-ops.workflows.triggers.${trigger}`),
  }));

  const handleCreate = async () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    await onSubmit({ name: trimmed, triggerType });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t("support-ops.workflows.createTitle")}</DialogTitle>
          <DialogDescription>
            {t("support-ops.workflows.createDescription")}
          </DialogDescription>
        </DialogHeader>
        <DialogPanel className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor={nameId}>
              {t("support-ops.workflows.workflowNameLabel")}
            </Label>
            <Input
              id={nameId}
              maxLength={120}
              value={name}
              placeholder={t("support-ops.workflows.workflowNamePlaceholder")}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>{t("support-ops.workflows.triggerLabel")}</Label>
            <Select
              items={triggerItems}
              value={triggerType}
              onValueChange={(next) => {
                if (next) setTriggerType(next as WorkflowTriggerType);
              }}
            >
              <SelectTrigger
                aria-label={t("support-ops.workflows.triggerLabel")}
              >
                <SelectValue>
                  {(current: WorkflowTriggerType | null) =>
                    current
                      ? t(`support-ops.workflows.triggers.${current}`)
                      : ""
                  }
                </SelectValue>
              </SelectTrigger>
              <PortalSelectContent>
                <SelectGroup>
                  {triggerItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </PortalSelectContent>
            </Select>
          </div>
        </DialogPanel>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={saving}
            onClick={() => onOpenChange(false)}
          >
            {t("support-ops.common.cancel")}
          </Button>
          <Button
            type="button"
            disabled={saving || !name.trim()}
            loading={saving}
            onClick={() => void handleCreate()}
          >
            {saving
              ? t("support-ops.common.saving")
              : t("support-ops.common.create")}
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
