import { useTranslation } from "react-i18next";
import type { SelectableToolOption } from "../skill.type";
import { ToolGroupList } from "./tool-group-list";

export interface ToolPickerProps {
  builtinTools: SelectableToolOption[];
  connectorTools: SelectableToolOption[];
  selected: string[];
  disabled?: boolean;
  onChange: (next: string[]) => void;
}

export function ToolPicker({
  builtinTools,
  connectorTools,
  selected,
  disabled,
  onChange,
}: ToolPickerProps) {
  const { t } = useTranslation("quills");
  const selectedSet = new Set(selected);

  const handleToggle = (name: string, checked: boolean) => {
    const next = new Set(selectedSet);
    if (checked) next.add(name);
    else next.delete(name);
    onChange([...next]);
  };

  if (builtinTools.length === 0 && connectorTools.length === 0) {
    return (
      <p className="rounded-lg border border-dashed px-3 py-2 text-xs text-muted-foreground">
        {t("ai-studio.skills.noToolsAvailable")}
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <ToolGroupList
        heading={t("ai-studio.skills.builtinToolsGroup")}
        items={builtinTools}
        selected={selectedSet}
        disabled={disabled}
        onToggle={handleToggle}
      />
      <ToolGroupList
        heading={t("ai-studio.skills.connectorToolsGroup")}
        items={connectorTools}
        selected={selectedSet}
        disabled={disabled}
        onToggle={handleToggle}
      />
    </div>
  );
}
