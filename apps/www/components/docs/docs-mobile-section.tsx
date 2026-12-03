"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { DocsSectionIcon } from "@/components/docs/docs-section-icon";
import { type DocsSidebarSection, sectionContainsPath } from "@/lib/docs/links";
import { cn } from "@/lib/utils";

function normalizePath(path: string): string {
  return path.replace(/\/+$/, "") || "/";
}

export function DocsMobileSection({
  section,
  pathname,
  onNavigate,
}: {
  section: DocsSidebarSection;
  pathname: string;
  onNavigate: () => void;
}) {
  const isActiveSection = sectionContainsPath(section, pathname);
  const [open, setOpen] = useState(isActiveSection);
  const current = normalizePath(pathname);

  return (
    <div className="border-b border-border/60 py-2 last:border-b-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          "flex min-h-11 w-full items-center justify-between gap-2 rounded-full px-2 text-left text-[15px] transition-colors hover:text-foreground",
          isActiveSection ? "text-foreground" : "text-muted-foreground",
        )}
      >
        <span className="flex items-center gap-2">
          <DocsSectionIcon icon={section.icon} className="size-4 shrink-0" />
          <span>{section.title}</span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform duration-150",
            open && "rotate-180",
          )}
        />
      </button>

      {open ? (
        <div className="mt-1 space-y-4 pb-2 pl-2">
          {section.groups.map((group) => (
            <div key={group.title} className="space-y-1">
              <p className="label-muted px-2 pb-1">{group.title}</p>
              <ul className="border-l">
                {group.items.map((item) => {
                  const active = normalizePath(item.href) === current;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={onNavigate}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "-ml-px block border-l py-2 pr-2 pl-4 text-[15px] transition-colors",
                          active
                            ? "border-foreground text-foreground"
                            : "border-transparent text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {item.title}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
