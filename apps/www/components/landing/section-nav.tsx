"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

// The section's own bar under the site navbar, as on Apple Newsroom: its name on the left, its
// parts on the right. Clear at the top, frosted with a hairline once the page scrolls under it.
export function SectionNav({
  title,
  href,
  links,
  current,
}: {
  title: string;
  href: string;
  links: { label: string; href: string }[];
  /** The link for the page being shown, drawn in full white and marked as the current page. */
  current?: string;
}) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 24);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  return (
    <nav
      aria-label={title}
      className={cn(
        "sticky top-[72px] z-40 border-b transition-[background-color,border-color] duration-300 motion-reduce:transition-none",
        scrolled
          ? "border-border bg-background/80 backdrop-blur-xl"
          : "border-transparent",
      )}
    >
      <div className="container-site flex h-12 items-center gap-6">
        <a href={href} className="shrink-0 text-[19px] tracking-[-0.01em]">
          {title}
        </a>
        {/* On phones the links scroll sideways; the fade says there is more. */}
        <ul className="-mr-3 ml-auto flex min-w-0 items-center gap-1 overflow-x-auto [scrollbar-width:none] max-md:[mask-image:linear-gradient(to_right,#000_80%,transparent)] [&::-webkit-scrollbar]:hidden">
          {links.map((link) => (
            <li key={link.href} className="shrink-0">
              <a
                href={link.href}
                aria-current={link.href === current ? "page" : undefined}
                className="inline-flex h-8 items-center rounded-full px-3 text-[13px] text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-[current=page]:text-foreground"
              >
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
