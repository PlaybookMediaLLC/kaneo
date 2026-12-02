import { ArrowUpRight } from "lucide-react";
import { Fragment, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The text card for index pages (comparisons and the like), drawn like the story cards on Apple
 * Newsroom: a rounded surface, a small uppercase label, the title, a short summary, and its meta
 * pinned to the bottom so a row of cards lines up.
 */
export function ContentCard({
  href,
  meta,
  title,
  body,
  footer,
  featured = false,
}: {
  href: string;
  meta?: ReactNode[];
  title: ReactNode;
  body: ReactNode;
  footer?: ReactNode;
  featured?: boolean;
}) {
  const [label, ...rest] = meta ?? [];
  return (
    <a
      className={cn(
        "group relative flex h-full flex-col rounded-2xl border bg-card p-6 transition-colors hover:border-foreground/25 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring",
        featured && "md:p-10",
      )}
      href={href}
    >
      <ArrowUpRight
        aria-hidden="true"
        className={cn(
          "absolute top-6 right-6 size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground motion-reduce:transition-none",
          featured && "md:top-10 md:right-10",
        )}
      />
      {label ? (
        <p className="pr-8 text-[12px] font-medium tracking-[0.08em] text-muted-foreground uppercase">
          {label}
        </p>
      ) : null}

      <h3
        className={cn(
          "text-pretty pr-8 tracking-[-0.01em]",
          label ? "mt-3" : "",
          featured
            ? "text-display-sm md:text-display-md"
            : "text-[19px] leading-snug",
        )}
      >
        {title}
      </h3>

      <p
        className={cn(
          "mt-3 leading-relaxed text-muted-foreground",
          featured ? "max-w-2xl text-[17px]" : "text-[15px]",
        )}
      >
        {body}
      </p>

      {rest.length || footer ? (
        <div className="mt-auto flex flex-wrap items-center gap-2 pt-8 text-[13px] text-muted-foreground">
          {rest.map((item, index) => (
            // eslint-disable-next-line react/no-array-index-key -- meta entries are a fixed, ordered list per card.
            <Fragment key={index}>
              {index > 0 ? <span aria-hidden="true">·</span> : null}
              <span>{item}</span>
            </Fragment>
          ))}
          {footer}
        </div>
      ) : null}
    </a>
  );
}
