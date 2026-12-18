"use client";

import { ArrowUpRight, Search, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import {
  type Connector,
  type ConnectorCategory,
  connectorCategories,
  connectorPath,
} from "@/lib/connectors";
import { cn } from "@/lib/utils";

type CategoryFilter = "All" | ConnectorCategory;

function monogram(name: string) {
  const words = name
    .replace(/[^A-Za-z0-9\s]+/g, " ")
    .trim()
    .split(/\s+/);
  if (words.length >= 2) {
    return `${words[0].charAt(0)}${words[1].charAt(0)}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

export function ConnectorDirectory({
  connectors,
}: {
  connectors: Connector[];
}) {
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>("All");
  const searchInputRef = useRef<HTMLInputElement>(null);

  const counts = useMemo(() => {
    const map: Record<string, number> = { All: connectors.length };
    for (const category of connectorCategories) {
      map[category] = 0;
    }
    for (const connector of connectors) {
      map[connector.category] = (map[connector.category] ?? 0) + 1;
    }
    return map;
  }, [connectors]);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return connectors.filter((connector) => {
      if (activeCategory !== "All" && connector.category !== activeCategory) {
        return false;
      }
      if (!normalized) return true;
      const haystack = [
        connector.name,
        connector.category,
        connector.tagline,
        connector.overview,
        connector.authMethod,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(normalized);
    });
  }, [connectors, query, activeCategory]);

  const pills: CategoryFilter[] = ["All", ...connectorCategories];

  return (
    <div>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full max-w-md">
          <label htmlFor="connector-search" className="sr-only">
            Search integrations
          </label>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <input
            ref={searchInputRef}
            id="connector-search"
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search connectors (e.g. GitHub, Zendesk, MCP, Stripe)..."
            className="h-11 w-full border border-border bg-background pr-10 pl-10 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                searchInputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="absolute top-1/2 right-2.5 grid size-7 -translate-y-1/2 place-items-center text-muted-foreground transition-colors hover:text-foreground"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>
        <p
          aria-live="polite"
          className="font-mono text-xs tracking-wide text-muted-foreground"
        >
          SHOWING {filtered.length} OF {connectors.length} INTEGRATIONS
        </p>
      </div>

      <div
        role="group"
        aria-label="Filter integrations by category"
        className="mt-5 flex flex-wrap gap-2"
      >
        {pills.map((category) => {
          const isActive = activeCategory === category;
          return (
            <button
              key={category}
              type="button"
              aria-pressed={isActive}
              onClick={() => setActiveCategory(category)}
              className={cn(
                "inline-flex items-center gap-2 border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                isActive
                  ? "border-foreground bg-foreground text-background"
                  : "border-border bg-background text-muted-foreground hover:border-foreground/40 hover:text-foreground",
              )}
            >
              <span>{category}</span>
              <span
                className={cn(
                  "font-mono text-[11px] tabular-nums",
                  isActive ? "text-background/75" : "text-muted-foreground",
                )}
              >
                {counts[category] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="mt-10 border border-border bg-stone-50 px-6 py-12 text-center dark:bg-ink-900">
          <p className="text-base font-medium text-foreground">
            No integrations match “{query}”
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            Try a different search term, or connect any internal or third-party
            tool with a Remote MCP server or webhooks.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setActiveCategory("All");
                searchInputRef.current?.focus();
              }}
              className="border border-border bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
            >
              Reset filters
            </button>
            <a
              href={connectorPath("custom-mcp")}
              className="border border-foreground bg-foreground px-4 py-2 text-sm font-medium text-background transition-opacity hover:opacity-90"
            >
              Explore Custom MCP
            </a>
          </div>
        </div>
      ) : (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((connector) => (
            <li key={connector.slug} className="flex">
              <a
                href={connectorPath(connector.slug)}
                className="group flex w-full flex-col justify-between border border-border bg-card p-6 transition-colors hover:border-foreground/45 hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:hover:bg-ink-900"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <span
                      aria-hidden="true"
                      className="grid size-10 shrink-0 place-items-center border border-border bg-background font-mono text-xs font-medium tracking-wider text-foreground"
                    >
                      {monogram(connector.name)}
                    </span>
                    <ArrowUpRight
                      aria-hidden="true"
                      className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground motion-reduce:transition-none"
                    />
                  </div>
                  <h3 className="mt-5 text-[17px] font-medium text-foreground">
                    {connector.name}
                  </h3>
                  <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                    {connector.tagline}
                  </p>
                </div>
                <div className="mt-5 flex items-center justify-between gap-2 border-t border-border pt-3.5 text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                  <span className="truncate">{connector.category}</span>
                  <span className="shrink-0">{connector.authMethod}</span>
                </div>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
