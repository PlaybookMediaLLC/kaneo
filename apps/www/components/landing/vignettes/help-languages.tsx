// Shows: help center articles published per language, each locale with its own pages.
// Code: apps/web/src/quills/pages/help-center-locale
import { BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import { vignette } from "@/lib/vignettes";
import { surface } from "./surface";

export function HelpLanguages() {
  const copy = vignette.languages;
  return (
    <div className={cn(surface, "mx-auto max-w-md p-5")}>
      <ul aria-label={copy.label} className="flex flex-wrap gap-1">
        {copy.codes.map((code) => (
          <li
            key={code}
            className={cn(
              "rounded-md px-2 py-1 font-mono text-[12px] font-medium",
              code === copy.active
                ? "bg-graphite-900 text-paper-50 dark:bg-paper-50 dark:text-graphite-900"
                : "text-muted-foreground ring-1 ring-foreground/10",
            )}
          >
            {code}
          </li>
        ))}
      </ul>
      <p lang="de" className="mt-5 text-xl font-semibold tracking-[-0.02em]">
        {copy.title}
      </p>
      <ul lang="de" className="mt-4 divide-y border-y">
        {copy.articles.map((article) => (
          <li
            key={article}
            className="flex items-center gap-2.5 py-2.5 text-[13px] font-medium"
          >
            <BookOpen
              className="size-3.5 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            {article}
          </li>
        ))}
      </ul>
    </div>
  );
}
