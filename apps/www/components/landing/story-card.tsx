import { Clock } from "lucide-react";
import { Shot } from "@/components/landing/home/kit";
import { formatBlogDate } from "@/lib/blog/format";
import type { GuideVisual } from "@/lib/guides/visuals";
import { cn } from "@/lib/utils";

// A story card in the manner of Apple Newsroom: picture first, a small uppercase label, the
// title, and the date pinned to the bottom so a row of cards lines up. `featured` lays the
// picture beside the text at full width.
export function StoryCard({
  href,
  label,
  title,
  date,
  visual,
  featured = false,
  className,
}: {
  href: string;
  label: string;
  title: string;
  /** ISO date, shown as "1 December 2026". */
  date: string;
  visual: GuideVisual;
  featured?: boolean;
  className?: string;
}) {
  return (
    <a
      href={href}
      className={cn(
        "group flex flex-col overflow-hidden rounded-2xl border bg-card transition-colors hover:border-foreground/25 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring",
        featured && "md:grid md:grid-cols-[1.55fr_1fr]",
        className,
      )}
    >
      <div className="relative aspect-[16/10] overflow-hidden bg-ink-900">
        <div className="absolute inset-0 transition-transform duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100">
          <Shot
            shot={visual.shot}
            crop={visual.crop}
            ratio="aspect-[16/10]"
            className="rounded-none shadow-none ring-0"
          />
        </div>
      </div>
      <div className={cn("flex flex-1 flex-col p-6", featured && "md:p-10")}>
        <p className="text-[12px] font-medium tracking-[0.08em] text-muted-foreground uppercase">
          {label}
        </p>
        <h3
          className={cn(
            "mt-3 text-pretty text-[19px] leading-snug tracking-[-0.01em]",
            featured && "md:text-display-sm",
          )}
        >
          {title}
        </h3>
        <p className="mt-auto flex items-center gap-1.5 pt-8 text-[13px] text-muted-foreground">
          <Clock className="size-3.5" aria-hidden="true" />
          <time dateTime={date}>{formatBlogDate(date)}</time>
        </p>
      </div>
    </a>
  );
}
