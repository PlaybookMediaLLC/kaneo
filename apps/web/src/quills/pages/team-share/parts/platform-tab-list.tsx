import { useRef, type KeyboardEvent } from "react";
import { Button } from "../../../ui/upstream";
import type { EmbedPlatformId } from "../platform-snippets";

export interface PlatformTabListProps {
  items: Array<{ id: EmbedPlatformId; label: string }>;
  selectedId: EmbedPlatformId;
  ariaLabel: string;
  onSelect: (id: EmbedPlatformId) => void;
}

/** Accessible WAI-ARIA tablist with roving tabIndex and arrow/Home/End navigation. */
export function PlatformTabList({
  items,
  selectedId,
  ariaLabel,
  onSelect,
}: PlatformTabListProps) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const onKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    let next = -1;
    if (event.key === "ArrowRight") next = (index + 1) % items.length;
    else if (event.key === "ArrowLeft")
      next = (index - 1 + items.length) % items.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = items.length - 1;
    if (next < 0) return;
    event.preventDefault();
    const target = items[next];
    if (!target) return;
    onSelect(target.id);
    tabRefs.current[next]?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="flex flex-wrap gap-1.5"
    >
      {items.map((item, index) => {
        const isSelected = selectedId === item.id;
        return (
          <Button
            key={item.id}
            ref={(el) => {
              tabRefs.current[index] = el;
            }}
            id={`widget-platform-tab-${item.id}`}
            type="button"
            role="tab"
            aria-selected={isSelected}
            aria-controls={`widget-platform-panel-${item.id}`}
            tabIndex={isSelected ? 0 : -1}
            variant={isSelected ? "default" : "outline"}
            size="sm"
            className="rounded-full"
            onClick={() => onSelect(item.id)}
            onKeyDown={(event) => onKeyDown(event, index)}
          >
            {item.label}
          </Button>
        );
      })}
    </div>
  );
}
