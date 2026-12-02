// Shows: the help center on your own domain, with your name and logo.
// Code: apps/api/src/quills/operations/domains.ts
import { Lock, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { vignette } from "@/lib/vignettes";
import { surface } from "./surface";

export function HelpDomain() {
  const copy = vignette.domain;
  return (
    <div className={cn(surface, "mx-auto max-w-md overflow-hidden")}>
      <p className="flex items-center gap-3 border-b bg-stone-50 px-3 py-2 dark:bg-ink-850">
        <span aria-hidden="true" className="flex gap-1">
          <span className="size-2 rounded-full bg-foreground/15" />
          <span className="size-2 rounded-full bg-foreground/15" />
          <span className="size-2 rounded-full bg-foreground/15" />
        </span>
        <span className="flex flex-1 items-center gap-1.5 rounded-md bg-background px-2 py-1 text-[12px] text-muted-foreground ring-1 ring-foreground/10">
          <Lock className="size-3 text-emerald-600" aria-hidden="true" />
          {copy.url}
        </span>
      </p>
      <div className="p-5">
        <p className="flex items-center gap-2 text-[13px] font-semibold">
          <span className="grid size-6 place-items-center rounded-md bg-emerald-700 text-[12px] font-bold text-paper-50">
            {copy.company.charAt(0)}
          </span>
          {copy.company}
        </p>
        <p className="mt-4 flex items-center gap-2 rounded-lg px-3 py-2 text-[12px] text-muted-foreground ring-1 ring-foreground/10">
          <Search className="size-3.5" aria-hidden="true" />
          {copy.search}
        </p>
        <ul className="mt-3 grid grid-cols-2 gap-2">
          {copy.collections.map((collection) => (
            <li
              key={collection.title}
              className="rounded-lg p-3 ring-1 ring-foreground/10"
            >
              <span className="block text-[13px] font-semibold">
                {collection.title}
              </span>
              <span className="block text-[12px] text-muted-foreground">
                {collection.count}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
