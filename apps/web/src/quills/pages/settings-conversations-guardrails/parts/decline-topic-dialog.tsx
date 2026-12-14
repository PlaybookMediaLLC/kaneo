import { useTranslation } from "react-i18next";
import type { PortalProblem } from "../../../core/types";
import {
  Dialog,
  DialogHeader,
  DialogPopup,
  DialogTitle,
} from "../../../ui/upstream";
import type {
  DeclineTopicFormValues,
  DeclineTopicItem,
} from "../guardrails.type";
import { DeclineTopicForm } from "./decline-topic-form";

export interface DeclineTopicDialogProps {
  open: boolean;
  topic: DeclineTopicItem | null;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: DeclineTopicFormValues) => Promise<PortalProblem | void>;
}

export function DeclineTopicDialog({
  open,
  topic,
  onOpenChange,
  onSubmit,
}: DeclineTopicDialogProps) {
  const { t } = useTranslation("quills");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {topic
              ? t("ai-studio.guardrails.decline.editTitle")
              : t("ai-studio.guardrails.decline.createTitle")}
          </DialogTitle>
        </DialogHeader>
        {open ? (
          <DeclineTopicForm
            key={topic?.id ?? "new"}
            topic={topic}
            onCancel={() => onOpenChange(false)}
            onSubmit={onSubmit}
          />
        ) : null}
      </DialogPopup>
    </Dialog>
  );
}
