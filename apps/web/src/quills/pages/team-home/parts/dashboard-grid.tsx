import { type ReactNode } from "react";

import type { Layout, Section } from "../layout";
export interface DashboardGridProps {
  layout: Layout;
  blocks: Record<Section, ReactNode>;
}

export function DashboardGrid({ layout, blocks }: DashboardGridProps) {
  const visible = layout.order.filter(
    (id) => !layout.hidden.includes(id) && blocks[id],
  );
  const primary = visible.filter((id) => !layout.side.includes(id));
  const side = visible.filter((id) => layout.side.includes(id));
  return (
    <div
      className="grid min-w-0 grid-cols-1 items-start gap-10 @min-[54rem]/overview:data-[split=true]:grid-cols-[minmax(0,1fr)_20rem]"
      data-split={!!primary.length && !!side.length}
    >
      {Object.entries({ primary, side }).map(
        ([id, stack]) =>
          stack.length > 0 && (
            <div
              className="desk-stack @container/stack flex min-w-0 flex-col gap-9"
              key={id}
            >
              {stack.map((id) => (
                <div className="contents" key={id}>
                  {blocks[id]}
                </div>
              ))}
            </div>
          ),
      )}
    </div>
  );
}
