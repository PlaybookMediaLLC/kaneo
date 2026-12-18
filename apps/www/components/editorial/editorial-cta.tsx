import { ArrowRight } from "lucide-react";
import { FrameMarked } from "@/components/editorial/frame-marked";
import { Button } from "@/components/ui/button";
import { links } from "@/lib/home";
import { cn } from "@/lib/utils";

export function EditorialCta({
  eyebrow,
  title,
  description,
  primaryCta = { href: links.signUp, label: "Start 14-day free trial" },
  secondaryCta = { href: "/contact-sales", label: "Contact sales" },
  className,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  primaryCta?: { href: string; label: string };
  secondaryCta?: { href: string; label: string };
  className?: string;
}) {
  return (
    <section className={cn("py-16 md:py-24", className)}>
      <div className="container-site">
        <FrameMarked tone="signal" className="px-6 py-14 text-center md:p-20">
          {eyebrow && (
            <p className="eyebrow-mono inline-flex items-center gap-2">
              <span
                aria-hidden="true"
                className="inline-block size-1.5 bg-signal"
              />
              {eyebrow}
            </p>
          )}
          <h2 className="mx-auto mt-4 max-w-2xl text-display-sm text-balance md:text-display-lg">
            {title}
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-pretty text-[16px] leading-relaxed text-muted-foreground">
            {description}
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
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
        </FrameMarked>
      </div>
    </section>
  );
}
