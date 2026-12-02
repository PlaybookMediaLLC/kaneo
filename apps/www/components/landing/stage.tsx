import { ArrowRight, ChevronRight } from "lucide-react";
import Image from "next/image";
import type { ReactNode } from "react";
import { Shot, type ScreenshotSource } from "@/components/landing/home/kit";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// The marketing site's building blocks: quiet two-tone headlines, numbered chapters split by
// hairlines, and real product screens framed as app windows over grayscale texture.

/** A headline in two lines: the statement, then a muted continuation at the same size. */
export function Headline({
  title,
  subtitle,
  as: Tag = "h2",
  size = "md",
  id,
  className,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  as?: "h1" | "h2" | "h3";
  size?: "xl" | "lg" | "md" | "sm";
  id?: string;
  className?: string;
}) {
  const scale = {
    xl: "text-display-lg md:text-display-xl",
    lg: "text-display-md md:text-display-lg",
    md: "text-display-sm md:text-display-md",
    sm: "text-display-sm",
  }[size];
  return (
    <Tag id={id} className={cn("text-balance", scale, className)}>
      <span className="block">{title}</span>
      {subtitle && (
        <span className="block text-muted-foreground">{subtitle}</span>
      )}
    </Tag>
  );
}

/** The primary call to action: a pill with a chevron that nudges on hover. */
export function PillCta({
  href,
  children,
  className,
  variant = "default",
}: {
  href: string;
  children: ReactNode;
  className?: string;
  variant?: "default" | "outline";
}) {
  return (
    <Button
      size="lg"
      variant={variant}
      className={cn(
        "group h-12 gap-1 rounded-full pr-4 pl-5 text-[15px] font-medium",
        className,
      )}
      render={<a href={href} />}
    >
      {children}
      <ChevronRight
        className="size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
        aria-hidden="true"
      />
    </Button>
  );
}

/** A quiet text link with an arrow. */
export function ArrowLink({
  href,
  children,
  className,
}: {
  href: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <a
      href={href}
      className={cn(
        "group inline-flex min-h-11 items-center gap-1.5 text-[15px] text-foreground transition-colors hover:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring",
        className,
      )}
    >
      {children}
      <ArrowRight
        className="size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
        aria-hidden="true"
      />
    </a>
  );
}

/**
 * A numbered chapter: a hairline, the chapter's name on the left, a two-tone headline and a
 * muted description on the right, then the chapter's pictures at full column width.
 */
export function Chapter({
  id,
  index,
  name,
  title,
  subtitle,
  description,
  cta,
  children,
}: {
  id: string;
  index?: string;
  name?: string;
  title: string;
  subtitle: string;
  description?: ReactNode;
  cta?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="border-t py-20 md:py-28"
    >
      <div className="grid gap-8 lg:grid-cols-2 lg:gap-6">
        {name ? (
          <p className="hidden text-display-sm md:block md:text-display-md">
            {index && (
              <span className="mr-4 text-muted-foreground tabular-nums">
                {index}
              </span>
            )}
            {name}
          </p>
        ) : (
          <span className="hidden lg:block" />
        )}
        <div className="flex flex-col items-start gap-10">
          <Headline id={`${id}-title`} title={title} subtitle={subtitle} />
          {description && (
            <p className="max-w-[40rem] text-pretty text-[19px] leading-[1.45] text-muted-foreground md:text-display-sm">
              {description}
            </p>
          )}
          {cta && (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              {cta}
            </div>
          )}
        </div>
      </div>
      {children && <div className="mt-16 md:mt-20">{children}</div>}
    </section>
  );
}

export type Texture = "waves" | "ripples" | "folds";

/** A rounded panel over grayscale texture that holds a product window. */
export function MediaPanel({
  texture,
  children,
  priority,
  className,
}: {
  texture: Texture;
  children: ReactNode;
  /** Above the fold the texture is the largest paint, so fetch it early (about 25 KB). */
  priority?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative isolate flex items-center justify-center overflow-hidden rounded-2xl bg-stone-100 px-4 py-10 sm:px-10 md:px-16 md:py-16 dark:bg-ink-900",
        className,
      )}
    >
      {/* Light on dark by default; inverted to dark on light for the light theme. */}
      <Image
        src={`/images/texture/${texture}.webp`}
        alt=""
        fill
        sizes="(max-width: 768px) 100vw, 1280px"
        priority={priority}
        className="-z-10 object-cover opacity-50 invert dark:opacity-90 dark:invert-0"
      />
      <div className="w-full min-w-0">{children}</div>
    </div>
  );
}

/**
 * A real product screen in a clean rounded frame, like the product pictures on Apple Newsroom.
 * The caption under it names the screen and says the data is sample data, so nobody reads the
 * names as customers.
 */
export function AppWindow({
  label,
  shot,
  crop,
  ratio = "aspect-[16/10]",
  priority,
  className,
}: {
  label: string;
  shot: ScreenshotSource;
  crop?: { x: number; y: number; zoom: number };
  ratio?: string;
  /** Set on the window above the fold, which is the page's largest image. */
  priority?: boolean;
  className?: string;
}) {
  return (
    <figure className={cn("mx-auto w-full max-w-4xl", className)}>
      <div className="overflow-hidden rounded-xl border border-black/10 shadow-[0_30px_80px_-20px_rgb(0_0_0/0.45)] dark:border-white/10">
        <Shot
          shot={shot}
          crop={crop}
          ratio={ratio}
          priority={priority}
          className="rounded-none shadow-none ring-0"
        />
      </div>
      <figcaption className="mt-3 text-center text-[13px] text-foreground/60">
        {label} · Sample data
      </figcaption>
    </figure>
  );
}

/** Three short points under a chapter's picture, each with an optional link. */
export function CardTrio({
  cards,
}: {
  cards: { title: string; body: string; href?: string }[];
}) {
  return (
    <ul className="mt-12 grid gap-10 md:grid-cols-3 md:gap-6">
      {cards.map((card) => (
        <li key={card.title}>
          <h3 className="text-[17px] text-foreground">{card.title}</h3>
          <p className="mt-1.5 max-w-sm text-pretty text-[15px] leading-relaxed text-muted-foreground">
            {card.body}
          </p>
          {card.href && (
            <ArrowLink href={card.href} className="mt-2 text-[14px]">
              Learn more
              <span className="sr-only"> about {card.title}</span>
            </ArrowLink>
          )}
        </li>
      ))}
    </ul>
  );
}
