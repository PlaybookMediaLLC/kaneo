import type { ReactNode } from "react";

// A ruled divider between sections.
export function SectionSeparator({ children }: { children: ReactNode }) {
  return <div className="border-t bg-background">{children}</div>;
}
