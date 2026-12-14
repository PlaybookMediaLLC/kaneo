import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Badge, Checkbox } from "../../../ui/upstream";
import type { SelectableToolOption } from "../use-available-tools";

export interface ToolPickerProps {
  builtinTools: SelectableToolOption[];
  connectorTools: SelectableToolOption[];
  selected: string[];
  disabled?: boolean;
  onChange: (next: string[]) => void;
}

function ToolGroupList({
  heading,
  items,
  selected,
  disabled,
  onToggle,
}: {
  heading: string;
  items: SelectableToolOption[];
  selected: Set<string>;
  disabled?: boolean;
  onToggle: (name: string, checked: boolean) => void;
}) {
  const baseId = useId();
  if (items.length === 0) return null;
  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-muted-foreground">{heading}</p>
      <div className="divide-y divide-border rounded-lg border border-border">
        {items.map((tool, index) => {
          const checked = selected.has(tool.name);
          const controlId = `${baseId}-${index}`;
          return (
            <div
              key={tool.name}
              className="flex items-start gap-2.5 px-3 py-2 text-sm hover:bg-muted/40"
            >
              <Checkbox
                id={controlId}
                checked={checked}
                disabled={disabled}
                onCheckedChange={(value) => onToggle(tool.name, value === true)}
                className="mt-0.5"
              />
              <label
                htmlFor={controlId}
                className="min-w-0 flex-1 cursor-pointer"
              >
                <span className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-xs font-medium">
                    {tool.label}
                  </span>
                  {tool.connectorName ? (
                    <Badge variant="outline" className="text-[10px]">
                      {tool.connectorName}
                    </Badge>
                  ) : null}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {tool.description}
                </span>
              </label>
            </div>
          );
        })}
      </div>
    </div>
  );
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
