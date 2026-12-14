import { useTranslation } from "react-i18next";
import {
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
  Textarea,
} from "../../ui/upstream";
import type {
  GuidanceAgentScope,
  ProposalFormState,
} from "./operator-proposal-helpers";

export interface OperatorProposalFieldsProps {
  id: string;
  form: ProposalFormState;
  onPatch: (patch: Partial<ProposalFormState>) => void;
}

function KbFields({ id, form, onPatch }: OperatorProposalFieldsProps) {
  const { t } = useTranslation("quills");
  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <Label htmlFor={`${id}-kb-title`}>{t("operator.dialog.kbTitle")}</Label>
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

function SkillFields({ id, form, onPatch }: OperatorProposalFieldsProps) {
  const { t } = useTranslation("quills");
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

function GuidanceFields({ id, form, onPatch }: OperatorProposalFieldsProps) {
  const { t } = useTranslation("quills");
  const agentItems = [
    {
      value: "agent",
      label: t("operator.dialog.guidanceAgentOptionAgent"),
    },
    {
      value: "copilot",
      label: t("operator.dialog.guidanceAgentOptionCopilot"),
    },
  ];
  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <Label htmlFor={`${id}-gd-name`}>
          {t("operator.dialog.guidanceName")}
        </Label>
        <Input
          id={`${id}-gd-name`}
          maxLength={80}
          value={form.guidanceName}
          onChange={(e) => onPatch({ guidanceName: e.target.value })}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor={`${id}-gd-when`}>
          {t("operator.dialog.guidanceAppliesWhen")}
        </Label>
        <Input
          id={`${id}-gd-when`}
          maxLength={500}
          value={form.guidanceAppliesWhen}
          onChange={(e) => onPatch({ guidanceAppliesWhen: e.target.value })}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor={`${id}-gd-inst`}>
          {t("operator.dialog.guidanceInstruction")}
        </Label>
        <Textarea
          id={`${id}-gd-inst`}
          rows={3}
          maxLength={1000}
          value={form.guidanceInstruction}
          onChange={(e) => onPatch({ guidanceInstruction: e.target.value })}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor={`${id}-gd-agent`}>
            {t("operator.dialog.guidanceAgent")}
          </Label>
          <Select
            items={agentItems}
            value={form.guidanceAgent}
            onValueChange={(value) => {
              if (value === "agent" || value === "copilot") {
                onPatch({ guidanceAgent: value as GuidanceAgentScope });
              }
            }}
          >
            <SelectTrigger id={`${id}-gd-agent`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {agentItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center justify-between gap-2 pt-5">
          <Label htmlFor={`${id}-gd-en`}>
            {t("operator.dialog.guidanceEnabled")}
          </Label>
          <Switch
            id={`${id}-gd-en`}
            checked={form.guidanceEnabled}
            onCheckedChange={(checked) => onPatch({ guidanceEnabled: checked })}
          />
        </div>
      </div>
    </div>
  );
}

export function OperatorProposalFields(props: OperatorProposalFieldsProps) {
  const { t } = useTranslation("quills");
  if (props.form.action === "disable") {
    return (
      <p className="rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
        {t("operator.dialog.disableNote")}
      </p>
    );
  }
  if (props.form.targetType === "kb_article") return <KbFields {...props} />;
  if (props.form.targetType === "agent_skill") {
    return <SkillFields {...props} />;
  }
  return <GuidanceFields {...props} />;
}
