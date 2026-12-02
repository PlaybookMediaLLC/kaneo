"use client";

import { useSearchContext } from "fumadocs-ui/contexts/search";
import { ChevronDown, Code2, Search } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { DocsSectionIcon } from "@/components/docs/docs-section-icon";
import { DocsThemeToggle } from "@/components/docs/docs-theme-toggle";
import { Kbd } from "@/components/ui/kbd";
import {
  API_REFERENCE_PATH,
  type DocsSidebarSection,
  sectionContainsPath,
} from "@/lib/docs/links";
import { cn } from "@/lib/utils";

function normalizePath(path: string): string {
  return path.replace(/\/+$/, "") || "/";
}

export function DocsSidebar({ sections }: { sections: DocsSidebarSection[] }) {
  const pathname = usePathname() || "/docs";
  const current = normalizePath(pathname);
  const { setOpenSearch } = useSearchContext();
  const activeLinkRef = useRef<HTMLAnchorElement | null>(null);

  const [openSections, setOpenSections] = useState<Record<string, boolean>>(
    () => {
      const initial: Record<string, boolean> = {};
      for (const section of sections) {
        initial[section.id] = sectionContainsPath(section, pathname);
      }
      if (!Object.values(initial).some(Boolean) && sections[0]) {
        initial[sections[0].id] = true;
      }
      return initial;
    },
  );

  useEffect(() => {
    setOpenSections((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const section of sections) {
        if (sectionContainsPath(section, pathname) && !next[section.id]) {
          next[section.id] = true;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [pathname, sections]);

  useEffect(() => {
    activeLinkRef.current?.scrollIntoView({
      block: "nearest",
      behavior: "auto",
    });
  }, [current]);

  const toggleSection = (id: string) => {
    setOpenSections((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  return (
    <aside
      aria-label="Documentation navigation"
      className="sticky top-[72px] z-30 hidden h-[calc(100dvh-72px)] flex-col lg:flex"
    >
      <div className="shrink-0 pt-8 pb-3">
        <button
          type="button"
          onClick={() => setOpenSearch(true)}
          className="flex h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-full border bg-card pr-2 pl-4 text-[14px] text-muted-foreground transition-colors hover:border-foreground/25 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2"
        >
          <span className="flex items-center gap-2">
            <Search aria-hidden="true" className="size-4 shrink-0" />
            <span>Search docs</span>
          </span>
          <Kbd className="rounded-full border bg-background px-2 text-[11px]">
            ⌘K
          </Kbd>
        </button>
      </div>

      <nav
        aria-label="Documentation sections"
        className="fd-scroll-container -mx-2 flex-1 overflow-y-auto px-2 pt-2 pb-8"
      >
        <div className="space-y-1">
          {sections.map((section) => {
            const isActiveSection = sectionContainsPath(section, pathname);
            const isOpen = Boolean(openSections[section.id]);

            return (
              <div key={section.id} className="pb-1">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => toggleSection(section.id)}
                  className={cn(
                    "flex min-h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-full px-2 text-left text-[15px] transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring",
                    isActiveSection
                      ? "text-foreground"
                      : "text-muted-foreground",
                  )}
                >
                  <span className="flex items-center gap-2">
                    <DocsSectionIcon
                      icon={section.icon}
                      className="size-4 shrink-0"
                    />
                    <span>{section.title}</span>
                  </span>
                  <ChevronDown
                    aria-hidden="true"
                    className={cn(
                      "size-3.5 shrink-0 text-muted-foreground transition-transform duration-150",
                      isOpen && "rotate-180",
                    )}
                  />
                </button>

                {isOpen ? (
                  <div className="mt-2 space-y-5 pb-3 pl-2">
                    {section.groups.map((group) => (
                      <div key={group.title} className="space-y-1">
                        <p className="label-muted px-2 pb-1">{group.title}</p>
                        <ul className="border-l">
                          {group.items.map((item) => {
                            const active = normalizePath(item.href) === current;
                            return (
                              <li key={item.href}>
                                <Link
                                  ref={active ? activeLinkRef : undefined}
                                  href={item.href}
                                  aria-current={active ? "page" : undefined}
                                  className={cn(
                                    "-ml-px block border-l py-1.5 pr-2 pl-4 text-[14px] leading-snug transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                                    active
                                      ? "border-foreground text-foreground"
                                      : "border-transparent text-muted-foreground hover:border-foreground/40 hover:text-foreground",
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
          })}
        </div>
      </nav>

      <div className="flex shrink-0 items-center justify-between gap-2 border-t py-3">
        <div className="flex items-center gap-1">
          <Link
            href={API_REFERENCE_PATH}
            className="-ml-2 inline-flex min-h-9 items-center gap-1.5 rounded-full px-2 text-[14px] text-muted-foreground transition-colors hover:text-foreground"
          >
            <Code2 aria-hidden="true" className="size-4" />
            <span>API reference</span>
          </Link>
        </div>
        <DocsThemeToggle />
      </div>
    </aside>
  );
}
