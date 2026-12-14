"use client";

import { Search, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { StoryCard } from "@/components/landing/story-card";
import type { GuideVisual } from "@/lib/guides/visuals";
import { cn } from "@/lib/utils";

export type GuideDirectoryItem = {
  slug: string;
  href: string;
  question: string;
  title: string;
  summary: string;
  description: string;
  updatedOn: string;
  label: string;
  groupId: string;
  visual: GuideVisual;
};

export type GuideDirectoryGroup = {
  id: string;
  title: string;
  label: string;
  guides: GuideDirectoryItem[];
};

export function GuideDirectory({
  groups,
  showFeatured = true,
  searchPlaceholder = "Search guides (e.g. help center, AI agent, roadmap, pricing)...",
}: {
  groups: GuideDirectoryGroup[];
  showFeatured?: boolean;
  searchPlaceholder?: string;
}) {
  const [query, setQuery] = useState("");
  const [activeGroup, setActiveGroup] = useState<string>("all");
  const searchInputRef = useRef<HTMLInputElement>(null);

  const resetFilters = () => {
    setQuery("");
    setActiveGroup("all");
    searchInputRef.current?.focus();
  };

  const allGuides = useMemo(
    () => groups.flatMap((group) => group.guides),
    [groups],
  );

  const normalizedQuery = query.trim().toLowerCase();
  const isFiltering = activeGroup !== "all" || normalizedQuery.length > 0;

  const filteredGuides = useMemo(() => {
    return allGuides.filter((guide) => {
      if (activeGroup !== "all" && guide.groupId !== activeGroup) return false;
      if (!normalizedQuery) return true;
      const haystack =
        `${guide.question} ${guide.title} ${guide.summary} ${guide.description} ${guide.label}`.toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [activeGroup, allGuides, normalizedQuery]);

  const firstGroup = groups[0];
  const [lead, ...firstRest] = firstGroup ? firstGroup.guides : [];

  return (
    <div>
      <div className="border-y border-border bg-stone-50/70 py-5 dark:bg-ink-900/50">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-md">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={searchPlaceholder}
              aria-label="Search guides"
              className="h-11 w-full border border-border bg-background pr-10 pl-10 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            />
            {query.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  searchInputRef.current?.focus();
                }}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 inline-flex size-7 -translate-y-1/2 items-center justify-center text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div
            role="group"
            aria-label="Filter guides by topic"
            className="flex flex-wrap gap-2"
          >
            <button
              type="button"
              aria-pressed={activeGroup === "all"}
              onClick={() => setActiveGroup("all")}
              className={cn(
                "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                activeGroup === "all"
                  ? "border-transparent bg-primary text-primary-foreground"
                  : "border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
            >
              <span>All guides</span>
              <span className="font-mono text-[11px]">{allGuides.length}</span>
            </button>
            {groups.map((group) => (
              <button
                key={group.id}
                type="button"
                aria-pressed={activeGroup === group.id}
                onClick={() => setActiveGroup(group.id)}
                className={cn(
                  "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  activeGroup === group.id
                    ? "border-transparent bg-primary text-primary-foreground"
                    : "border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground",
                )}
              >
                <span>{group.label}</span>
                <span className="font-mono text-[11px]">
                  {group.guides.length}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div
          className={
            isFiltering
              ? "mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3 text-xs text-muted-foreground"
              : "sr-only"
          }
        >
          <p aria-live="polite" aria-atomic="true">
            Showing{" "}
            <span className="font-medium text-foreground">
              {filteredGuides.length}
            </span>{" "}
            of {allGuides.length} guides
            {normalizedQuery ? ` matching “${query.trim()}”` : ""}
          </p>
          {isFiltering ? (
            <button
              type="button"
              onClick={resetFilters}
              className="font-medium text-foreground underline underline-offset-4 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-ring"
            >
              Reset filters
            </button>
          ) : null}
        </div>
      </div>

      {isFiltering ? (
        <div className="pt-10">
          <h2 className="sr-only">Filtered guides</h2>
          {filteredGuides.length > 0 ? (
            <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filteredGuides.map((guide) => (
                <li key={guide.slug} className="flex">
                  <StoryCard
                    className="w-full"
                    href={guide.href}
                    label={guide.label}
                    title={guide.question}
                    date={guide.updatedOn}
                    visual={guide.visual}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <div className="border border-border bg-stone-50 px-6 py-14 text-center dark:bg-ink-900">
              <p className="text-base font-medium text-foreground">
                No guides matched “{query.trim()}”.
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                Try another keyword like help center, AI agent, roadmap, or
                feedback—or browse all {allGuides.length} guides.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-5 inline-flex h-10 items-center border border-border bg-background px-4 text-sm font-medium text-foreground transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
              >
                Show all guides
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-20 pt-12 md:space-y-24">
          {groups.map((group, index) => {
            const useLead = showFeatured && index === 0 && Boolean(lead);
            const cards = useLead ? firstRest : group.guides;
            return (
              <section
                key={group.id}
                id={group.id}
                aria-labelledby={`${group.id}-title`}
              >
                <div className="flex items-baseline justify-between gap-6">
                  <h2
                    id={`${group.id}-title`}
                    className="text-display-sm md:text-display-md"
                  >
                    {group.title}
                  </h2>
                  <p className="shrink-0 text-[14px] text-muted-foreground">
                    {group.guides.length}{" "}
                    {group.guides.length === 1 ? "guide" : "guides"}
                  </p>
                </div>
                {useLead && lead ? (
                  <StoryCard
                    featured
                    className="mt-8"
                    href={lead.href}
                    label={group.label}
                    title={lead.question}
                    date={lead.updatedOn}
                    visual={lead.visual}
                  />
                ) : null}
                <ul className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {cards.map((guide) => (
                    <li key={guide.slug} className="flex">
                      <StoryCard
                        className="w-full"
                        href={guide.href}
                        label={group.label}
                        title={guide.question}
                        date={guide.updatedOn}
                        visual={guide.visual}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
