"use client";

import { ArrowUpRight, Search, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import {
  type GlossaryCategory,
  type GlossaryTerm,
  glossaryAlphabet,
  glossaryCategories,
  glossaryPath,
} from "@/lib/glossary";
import { cn } from "@/lib/utils";

const ALPHABET = glossaryAlphabet();

function firstLetter(term: string): string {
  const match = term.trim().toUpperCase().match(/[A-Z]/);
  return match ? match[0] : "#";
}

export function GlossaryDirectory({ terms }: { terms: GlossaryTerm[] }) {
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<
    GlossaryCategory | "all"
  >("all");
  const searchInputRef = useRef<HTMLInputElement>(null);

  const resetFilters = () => {
    setQuery("");
    setActiveCategory("all");
    searchInputRef.current?.focus();
  };

  const normalizedQuery = query.trim().toLowerCase();
  const isFiltering = activeCategory !== "all" || normalizedQuery.length > 0;

  const categoryCounts = useMemo(() => {
    const counts = new Map<GlossaryCategory, number>();
    for (const category of glossaryCategories) counts.set(category, 0);
    for (const item of terms) {
      counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
    }
    return counts;
  }, [terms]);

  const filteredTerms = useMemo(() => {
    return terms
      .filter((item) => {
        if (activeCategory !== "all" && item.category !== activeCategory) {
          return false;
        }
        if (!normalizedQuery) return true;
        const haystack =
          `${item.term} ${item.shortDefinition} ${item.category} ${item.slug}`.toLowerCase();
        return haystack.includes(normalizedQuery);
      })
      .sort((a, b) => a.term.localeCompare(b.term));
  }, [activeCategory, normalizedQuery, terms]);

  const groupedByLetter = useMemo(() => {
    const groups = new Map<string, GlossaryTerm[]>();
    for (const item of filteredTerms) {
      const letter = firstLetter(item.term);
      const list = groups.get(letter) ?? [];
      list.push(item);
      groups.set(letter, list);
    }
    return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [filteredTerms]);

  const activeLetters = useMemo(
    () => new Set(groupedByLetter.map(([letter]) => letter)),
    [groupedByLetter],
  );

  return (
    <div>
      <div className="border-y border-border bg-stone-50/70 py-6 dark:bg-ink-900/50">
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
              placeholder="Search terms (e.g. RAG, evals, MCP, RLS, BYOK)..."
              aria-label="Search glossary terms"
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
            aria-label="Filter glossary by category"
            className="flex flex-wrap gap-2"
          >
            <button
              type="button"
              aria-pressed={activeCategory === "all"}
              onClick={() => setActiveCategory("all")}
              className={cn(
                "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                activeCategory === "all"
                  ? "border-transparent bg-primary text-primary-foreground"
                  : "border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
            >
              <span>All terms</span>
              <span className="font-mono text-[11px]">{terms.length}</span>
            </button>
            {glossaryCategories.map((category) => (
              <button
                key={category}
                type="button"
                aria-pressed={activeCategory === category}
                onClick={() => setActiveCategory(category)}
                className={cn(
                  "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  activeCategory === category
                    ? "border-transparent bg-primary text-primary-foreground"
                    : "border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground",
                )}
              >
                <span>{category}</span>
                <span className="font-mono text-[11px]">
                  {categoryCounts.get(category) ?? 0}
                </span>
              </button>
            ))}
          </div>
        </div>

        <nav
          aria-label="Jump to letter"
          className="mt-5 flex flex-wrap gap-1 border-t border-border/70 pt-4"
        >
          {ALPHABET.map((letter) => {
            const hasTerms = activeLetters.has(letter);
            return hasTerms ? (
              <a
                key={letter}
                href={`#letter-${letter}`}
                className="inline-flex size-8 items-center justify-center border border-border bg-background font-mono text-xs font-medium text-foreground transition-colors hover:border-foreground/40 hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {letter}
              </a>
            ) : (
              <span
                key={letter}
                aria-hidden="true"
                className="inline-flex size-8 items-center justify-center border border-transparent font-mono text-xs text-muted-foreground/40 select-none"
              >
                {letter}
              </span>
            );
          })}
        </nav>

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
              {filteredTerms.length}
            </span>{" "}
            of {terms.length} terms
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

      {groupedByLetter.length > 0 ? (
        <div className="divide-y divide-border pt-6">
          {groupedByLetter.map(([letter, items]) => (
            <section
              key={letter}
              id={`letter-${letter}`}
              aria-labelledby={`heading-letter-${letter}`}
              className="scroll-mt-24 py-10 md:py-12"
            >
              <div className="grid gap-8 lg:grid-cols-[5rem_minmax(0,1fr)]">
                <div className="flex items-baseline justify-between lg:block">
                  <h2
                    id={`heading-letter-${letter}`}
                    className="font-mono text-3xl font-medium tracking-tight text-foreground md:text-4xl"
                  >
                    {letter}
                  </h2>
                  <p className="font-mono text-xs text-muted-foreground lg:mt-2">
                    {items.length} {items.length === 1 ? "term" : "terms"}
                  </p>
                </div>

                <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {items.map((item) => (
                    <li key={item.slug} className="flex">
                      <a
                        href={glossaryPath(item.slug)}
                        className="group flex w-full flex-col border border-border bg-card p-5 transition-colors hover:border-foreground/35 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <span className="eyebrow-mono text-[11px]">
                            {item.category}
                          </span>
                          <ArrowUpRight
                            aria-hidden="true"
                            className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground motion-reduce:transition-none"
                          />
                        </div>
                        <h3 className="mt-3 text-base font-medium leading-snug text-foreground">
                          {item.term}
                        </h3>
                        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                          {item.shortDefinition}
                        </p>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="mt-10 border border-border bg-stone-50 px-6 py-14 text-center dark:bg-ink-900">
          <p className="text-base font-medium text-foreground">
            No glossary terms matched “{query.trim()}”.
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            Try searching for grounding, MCP, RLS, CSAT, or BYOK—or reset your
            filters to view all {terms.length} definitions.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-5 inline-flex h-10 items-center border border-border bg-background px-4 text-sm font-medium text-foreground transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
          >
            Show all terms
          </button>
        </div>
      )}
    </div>
  );
}
