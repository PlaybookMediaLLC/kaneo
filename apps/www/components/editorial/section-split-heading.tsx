import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function SectionSplitHeading({
  id,
  lead,
  accent,
  description,
  cta,
  className,
}: {
  id?: string;
  lead: string;
  accent?: string;
  description?: string;
  cta?: { href: string; label: string };
  className?: string;
}) {
  return (
    <div className={cn("max-w-4xl", className)}>
      <h2 id={id} className="text-display-sm md:text-display-lg text-balance">
        <span className="block text-foreground">{lead}</span>
        {accent && (
          <span className="mt-1 block text-muted-foreground md:pl-16">
            {accent}
          </span>
        )}
      </h2>
      {description && (
        <p className="mt-5 max-w-2xl text-pretty text-[16px] leading-relaxed text-muted-foreground">
          {description}
        </p>
      )}
      {cta && (
        <a
          href={cta.href}
          className="link-quiet mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-foreground"
        >
          {cta.label}
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </a>
      )}
    </div>
  );
}
