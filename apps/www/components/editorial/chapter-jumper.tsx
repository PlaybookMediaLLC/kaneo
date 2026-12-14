"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export type ChapterItem = {
  id: string;
  number: string;
  label: string;
};

export function ChapterJumper({
  chapters,
  className,
}: {
  chapters: ChapterItem[];
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState(chapters[0]?.id ?? "");
  const listId = useId();
  const containerRef = useRef<HTMLElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (chapters.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveId(entry.target.id);
          }
        }
      },
      { rootMargin: "-25% 0px -65% 0px" },
    );
    for (const ch of chapters) {
      const el = document.getElementById(ch.id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [chapters]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const onPointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onPointerDown);
    };
  }, [open]);

  const current =
    chapters.find((c) => c.id === activeId) ?? chapters[0] ?? null;
  if (!current) return null;

  return (
    <nav
      ref={containerRef}
      aria-label="Page sections"
      className={cn("fixed bottom-5 left-5 z-30 hidden md:block", className)}
    >
      {open && (
        <ul
          id={listId}
          className="mb-2 max-h-72 w-64 overflow-y-auto border border-border bg-background p-1.5 shadow-float"
        >
          {chapters.map((ch) => (
            <li key={ch.id}>
              <a
                href={`#${ch.id}`}
                aria-current={ch.id === current.id ? "location" : undefined}
                onClick={() => setOpen(false)}
                className={cn(
                  "flex items-center gap-3 px-2.5 py-2 text-xs transition-colors hover:bg-stone-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring dark:hover:bg-ink-850",
                  ch.id === current.id
                    ? "font-medium text-foreground"
                    : "text-muted-foreground",
                )}
              >
                <span className="font-mono text-[11px] text-muted-foreground">
                  {ch.number}
                </span>
                <span className="truncate">{ch.label}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((prev) => !prev)}
        className="flex items-center gap-3 border border-border bg-background/95 px-3.5 py-2 text-xs font-medium text-foreground shadow-raised backdrop-blur-sm transition-colors hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:hover:bg-ink-850"
      >
        <span className="sr-only">Jump to section, current:</span>
        <span className="font-mono text-[11px] text-muted-foreground">
          {current.number}
        </span>
        <span>{current.label}</span>
        <ChevronDown
          className={cn(
            "size-3.5 text-muted-foreground transition-transform motion-reduce:transition-none",
            open && "rotate-180",
          )}
          aria-hidden="true"
        />
      </button>
    </nav>
  );
}
