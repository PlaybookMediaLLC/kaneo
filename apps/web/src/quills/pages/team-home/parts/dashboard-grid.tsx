import { type ReactNode } from "react";

import type { Layout, Section } from "../layout";
export function DashboardGrid({
  layout,
  blocks,
}: {
  layout: Layout;
  blocks: Record<Section, ReactNode>;
}) {
  const visible = layout.order.filter(
    (id) => !layout.hidden.includes(id) && blocks[id],
  );
  const primary = visible.filter((id) => !layout.side.includes(id));
  const side = visible.filter((id) => layout.side.includes(id));
  return (
    <div className="desk-grid" data-split={!!primary.length && !!side.length}>
      {Object.entries({ primary, side }).map(
        ([id, stack]) =>
          stack.length > 0 && (
            <div className="desk-stack" key={id}>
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
