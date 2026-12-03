"use client";

import { useSearchContext } from "fumadocs-ui/contexts/search";
import { ChevronDown, Search, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { DocsMobileSection } from "@/components/docs/docs-mobile-section";
import { DocsThemeToggle } from "@/components/docs/docs-theme-toggle";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetPopup,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  API_REFERENCE_PATH,
  DOCS_BASE_PATH,
  type DocsSidebarSection,
} from "@/lib/docs/links";

// Below lg the sidebar is hidden, so this bar under the site navbar opens the docs sections
// and search. The site navbar above it carries the logo, menus and sign-up.
export function DocsShellNav({ sections }: { sections: DocsSidebarSection[] }) {
  const pathname = usePathname() || DOCS_BASE_PATH;
  const { setOpenSearch } = useSearchContext();
  const [open, setOpen] = useState(false);
  const current = sections
    .flatMap((section) => section.groups.flatMap((group) => group.items))
    .find((item) => item.href.replace(/\/+$/, "") === pathname);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => {
      if (desktop.matches) setOpen(false);
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  return (
    <div className="sticky top-[72px] z-40 border-b bg-background/90 backdrop-blur-xl lg:hidden">
      <div className="container-site flex h-12 items-center justify-between gap-2">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger
            render={
              <button
                type="button"
                className="-ml-2 inline-flex min-h-10 min-w-0 cursor-pointer items-center gap-1.5 rounded-full px-2 text-[15px] text-foreground focus-visible:outline-2 focus-visible:outline-ring"
              />
            }
          >
            <span className="truncate">
              {current?.title ?? "Documentation"}
            </span>
            <ChevronDown
              aria-hidden="true"
              className="size-4 shrink-0 text-muted-foreground"
            />
          </SheetTrigger>
          <SheetPopup
            side="left"
            showCloseButton={false}
            className="w-[86vw] max-w-sm bg-background p-0"
          >
            <SheetTitle className="sr-only">Documentation menu</SheetTitle>
            <div className="flex h-14 shrink-0 items-center justify-between border-b px-4">
              <Link
                href={DOCS_BASE_PATH}
                onClick={() => setOpen(false)}
                className="text-[15px]"
              >
                Documentation
              </Link>
              <SheetClose
                aria-label="Close documentation menu"
                render={
                  <Button
                    className="size-10 rounded-full"
                    size="icon"
                    variant="ghost"
                  />
                }
              >
                <X className="size-5" />
              </SheetClose>
            </div>
            <div className="fd-scroll-container flex-1 overflow-y-auto px-3 py-3">
              {sections.map((section) => (
                <DocsMobileSection
                  key={section.id}
                  section={section}
                  pathname={pathname}
                  onNavigate={() => setOpen(false)}
                />
              ))}
            </div>
            <div className="flex items-center justify-between border-t p-3">
              <Link
                href={API_REFERENCE_PATH}
                onClick={() => setOpen(false)}
                className="rounded-full px-3 py-2 text-[14px] text-muted-foreground hover:text-foreground"
              >
                API reference
              </Link>
              <DocsThemeToggle />
            </div>
          </SheetPopup>
        </Sheet>
        <Button
          type="button"
          variant="ghost"
          aria-label="Search documentation"
          onClick={() => setOpenSearch(true)}
          className="size-10 rounded-full text-muted-foreground hover:text-foreground"
        >
          <Search className="size-[18px]" />
        </Button>
      </div>
    </div>
  );
}
