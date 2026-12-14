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

export interface OperatorGuidanceFieldsProps {
  id: string;
  form: ProposalFormState;
  onPatch: (patch: Partial<ProposalFormState>) => void;
}

export function OperatorGuidanceFields({
  id,
  form,
  onPatch,
}: OperatorGuidanceFieldsProps) {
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
