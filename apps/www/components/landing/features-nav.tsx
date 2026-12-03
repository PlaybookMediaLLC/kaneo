"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

// The sticky list of feature groups on /features, marking the group that is on screen.
export function FeaturesNav({
  groups,
}: {
  groups: { id: string; title: string }[];
}) {
  const [active, setActive] = useState(groups[0]?.id);

  useEffect(() => {
    // The group being read is the last one whose top has passed 30% of the screen; above the
    // first group, the first. Checked on every scroll, so a jump to the top never leaves a
    // stale group marked.
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = window.innerHeight * 0.3;
      let current = groups[0]?.id;
      for (const group of groups) {
        const el = document.getElementById(group.id);
        if (el && el.getBoundingClientRect().top <= line) current = group.id;
      }
      setActive(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [groups]);

  return (
    <nav aria-label="Feature groups" className="hidden md:block">
      <ul className="sticky top-24 space-y-0.5 text-sm">
        {groups.map((group) => (
          <li key={group.id}>
            <a
              href={`#${group.id}`}
              aria-current={active === group.id ? "true" : undefined}
              className={cn(
                "block rounded-full px-3 py-1.5 text-muted-foreground transition-colors hover:bg-foreground/[0.05] hover:text-foreground",
                active === group.id &&
                  "bg-foreground/[0.06] font-medium text-foreground",
              )}
            >
              {group.title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
