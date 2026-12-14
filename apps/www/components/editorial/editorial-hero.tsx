import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { links } from "@/lib/home";
import { cn } from "@/lib/utils";

export function EditorialHero({
  eyebrow,
  title,
  highlight,
  description,
  primaryCta = { href: links.signUp, label: "Start free trial" },
  secondaryCta = { href: "/demo", label: "View demo" },
  badges,
  visual,
  className,
}: {
  eyebrow: string;
  title: string;
  highlight?: string;
  description: string;
  primaryCta?: { href: string; label: string };
  secondaryCta?: { href: string; label: string };
  badges?: string[];
  visual?: ReactNode;
  className?: string;
}) {
  const titleNode = (() => {
    if (!highlight) return title;
    const idx = title.indexOf(highlight);
    if (idx === -1) return title;
    return (
      <>
        {title.slice(0, idx)}
        <mark className="highlight">{highlight}</mark>
        {title.slice(idx + highlight.length)}
      </>
    );
  })();

  return (
    <section
      className={cn(
        "border-b border-border py-14 md:py-20 lg:py-24",
        className,
      )}
    >
      <div className="container-site">
        <div
          className={cn(
            "grid gap-12",
            visual
              ? "lg:grid-cols-[1.05fr_0.95fr] lg:items-center"
              : "max-w-3xl",
          )}
        >
          <div className="min-w-0">
            <p className="eyebrow-mono inline-flex items-center gap-2">
              <span
                aria-hidden="true"
                className="inline-block size-1.5 bg-signal"
              />
              {eyebrow}
            </p>
            <h1 className="mt-5 text-display-md text-balance text-foreground md:text-display-xl">
              {titleNode}
            </h1>
            <p className="mt-5 max-w-xl text-pretty text-[17px] leading-relaxed text-muted-foreground">
              {description}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button
                size="lg"
                className="rounded-none px-6"
                render={<a href={primaryCta.href} />}
              >
                {primaryCta.label}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
              {secondaryCta && (
                <Button
                  size="lg"
                  variant="outline"
                  className="rounded-none px-6"
                  render={<a href={secondaryCta.href} />}
                >
                  {secondaryCta.label}
                </Button>
              )}
            </div>
            {badges && badges.length > 0 && (
              <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-[13px] text-muted-foreground">
                {badges.map((badge) => (
                  <li key={badge} className="inline-flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="size-1.5 bg-foreground/50 dark:bg-signal"
                    />
                    {badge}
                  </li>
                ))}
              </ul>
            )}
          </div>
          {visual && <div className="min-w-0">{visual}</div>}
        </div>
      </div>
    </section>
  );
}
