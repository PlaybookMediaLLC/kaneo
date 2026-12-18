import { useId } from "react";
import { Badge, Checkbox, Label } from "../../../ui/upstream";
import type { SelectableToolOption } from "../skill.type";

export interface ToolGroupListProps {
  heading: string;
  items: SelectableToolOption[];
  selected: Set<string>;
  disabled?: boolean;
  onToggle: (name: string, checked: boolean) => void;
}

export function ToolGroupList({
  heading,
  items,
  selected,
  disabled,
  onToggle,
}: ToolGroupListProps) {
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
              <Label
                htmlFor={controlId}
                className="block min-w-0 flex-1 cursor-pointer font-normal"
              >
                <span className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-xs font-medium">
                    {tool.label}
                  </span>
                  {tool.connectorName ? (
                    <Badge variant="outline" className="text-xs">
                      {tool.connectorName}
                    </Badge>
                  ) : null}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {tool.description}
                </span>
              </Label>
            </div>
          );
        })}
      </div>
    </div>
  );
}
