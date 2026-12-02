// Shows: issues from a connected GitHub repository arrive in the inbox next to every other conversation.
// Code: apps/api/src/quills/support/github-inbox.ts
import { ArrowDown, CircleDot } from "lucide-react";
import { GithubIcon } from "@/components/icons/github-icon";
import { cn } from "@/lib/utils";
import { vignette } from "@/lib/vignettes";
import { pill, surface } from "./surface";

export function GithubIssue() {
  const copy = vignette.github;
  return (
    <div className="mx-auto flex max-w-sm flex-col items-stretch">
      <div className={cn(surface, "p-4")}>
        <p className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
          <GithubIcon className="size-3.5" aria-hidden="true" />
          {copy.repo}
        </p>
        <p className="mt-2 flex items-start gap-2 text-[14px] leading-snug font-semibold">
          <CircleDot
            className="mt-0.5 size-4 shrink-0 text-emerald-600"
            aria-hidden="true"
          />
          <span>
            {copy.title}{" "}
            <span className="font-normal text-muted-foreground">
              {copy.number}
            </span>
          </span>
        </p>
        <p className="mt-2.5 flex items-center gap-2 pl-6 text-[12px] text-muted-foreground">
          <span
            className={cn(
              pill,
              "bg-red-50 text-red-700 ring-red-200 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-500/30",
            )}
          >
            {copy.label}
          </span>
          {copy.author}
        </p>
      </div>
      <ArrowDown
        className="mx-auto my-2 size-4 text-muted-foreground"
        aria-hidden="true"
      />
      <div className={cn(surface, "flex items-center gap-3 px-4 py-3")}>
        <span className={cn(pill, "font-mono uppercase")}>
          {copy.inbox.tag}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-semibold">
            {copy.inbox.title}
          </span>
          <span className="block truncate text-[12px] text-muted-foreground">
            {copy.title}
          </span>
        </span>
        <span className="text-[12px] text-muted-foreground">
          {copy.inbox.age}
        </span>
      </div>
    </div>
  );
}
