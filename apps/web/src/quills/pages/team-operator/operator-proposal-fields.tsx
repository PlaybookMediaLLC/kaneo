import { useTranslation } from "react-i18next";
import { Input, Label, Switch, Textarea } from "../../ui/upstream";
import { OperatorGuidanceFields } from "./operator-guidance-fields";
import type { ProposalFormState } from "./operator-proposal-helpers";

export interface OperatorProposalFieldsProps {
  id: string;
  form: ProposalFormState;
  onPatch: (patch: Partial<ProposalFormState>) => void;
}

export function OperatorProposalFields({
  id,
  form,
  onPatch,
}: OperatorProposalFieldsProps) {
  const { t } = useTranslation("quills");

  if (form.action === "disable") {
    return (
      <p className="rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
        {t("operator.dialog.disableNote")}
      </p>
    );
  }

  if (form.targetType === "kb_article") {
    return (
      <div className="space-y-3">
        <div className="space-y-1">
          <Label htmlFor={`${id}-kb-title`}>
            {t("operator.dialog.kbTitle")}
          </Label>
          <Input
            id={`${id}-kb-title`}
            maxLength={200}
            value={form.kbTitle}
            onChange={(e) => onPatch({ kbTitle: e.target.value })}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${id}-kb-desc`}>
            {t("operator.dialog.kbDescription")}
          </Label>
          <Input
            id={`${id}-kb-desc`}
            maxLength={300}
            value={form.kbDescription}
            onChange={(e) => onPatch({ kbDescription: e.target.value })}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${id}-kb-content`}>
            {t("operator.dialog.kbContent")}
          </Label>
          <Textarea
            id={`${id}-kb-content`}
            rows={4}
            maxLength={10000}
            value={form.kbContent}
            onChange={(e) => onPatch({ kbContent: e.target.value })}
          />
        </div>
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor={`${id}-kb-pub`}>
            {t("operator.dialog.kbPublished")}
          </Label>
          <Switch
            id={`${id}-kb-pub`}
            checked={form.kbPublished}
            onCheckedChange={(checked) => onPatch({ kbPublished: checked })}
          />
        </div>
      </div>
    );
  }

  if (form.targetType === "agent_skill") {
    return (
      <div className="space-y-3">
        <div className="space-y-1">
          <Label htmlFor={`${id}-sk-name`}>
            {t("operator.dialog.skillName")}
          </Label>
          <Input
            id={`${id}-sk-name`}
            maxLength={80}
            value={form.skillName}
            onChange={(e) => onPatch({ skillName: e.target.value })}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${id}-sk-when`}>
            {t("operator.dialog.skillWhenToUse")}
          </Label>
          <Input
            id={`${id}-sk-when`}
            maxLength={240}
            value={form.skillWhenToUse}
            onChange={(e) => onPatch({ skillWhenToUse: e.target.value })}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${id}-sk-inst`}>
            {t("operator.dialog.skillInstructions")}
          </Label>
          <Textarea
            id={`${id}-sk-inst`}
            rows={4}
            maxLength={8000}
            value={form.skillInstructions}
            onChange={(e) => onPatch({ skillInstructions: e.target.value })}
          />
        </div>
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor={`${id}-sk-en`}>
            {t("operator.dialog.skillEnabled")}
          </Label>
          <Switch
            id={`${id}-sk-en`}
            checked={form.skillEnabled}
            onCheckedChange={(checked) => onPatch({ skillEnabled: checked })}
          />
        </div>
      </div>
    );
  }

  return <OperatorGuidanceFields id={id} form={form} onPatch={onPatch} />;
}
