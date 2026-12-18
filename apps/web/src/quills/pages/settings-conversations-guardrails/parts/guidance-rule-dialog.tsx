import { useTranslation } from "react-i18next";
import type { PortalProblem } from "../../../core/types";
import {
  Dialog,
  DialogHeader,
  DialogPopup,
  DialogTitle,
} from "../../../ui/upstream";
import type {
  GuidanceRuleFormValues,
  GuidanceRuleItem,
} from "../guardrails.type";
import { GuidanceRuleForm } from "./guidance-rule-form";

export interface GuidanceRuleDialogProps {
  open: boolean;
  rule: GuidanceRuleItem | null;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: GuidanceRuleFormValues) => Promise<PortalProblem | void>;
}

export function GuidanceRuleDialog({
  open,
  rule,
  onOpenChange,
  onSubmit,
}: GuidanceRuleDialogProps) {
  const { t } = useTranslation("quills");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {rule
              ? t("ai-studio.guardrails.guidance.editTitle")
              : t("ai-studio.guardrails.guidance.createTitle")}
          </DialogTitle>
        </DialogHeader>
        {open ? (
          <GuidanceRuleForm
            key={rule?.id ?? "new"}
            rule={rule}
            onCancel={() => onOpenChange(false)}
            onSubmit={onSubmit}
          />
        ) : null}
      </DialogPopup>
    </Dialog>
  );
}
