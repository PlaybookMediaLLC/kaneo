import { ArrowRight } from "lucide-react";
import Image from "next/image";
import type { ReactNode } from "react";
import { Shot, type ScreenshotSource } from "@/components/landing/home/kit";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// The marketing site's building blocks, after unkey.com: square corners, hairline cells, mono
// section chips, two-tone headlines, and real product screens over grayscale texture.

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

/** Marks one phrase of a text with the highlighter; the text is unchanged if it's missing. */
export function Highlight({ text, phrase }: { text: string; phrase: string }) {
  const at = text.indexOf(phrase);
  if (at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <mark className="highlight">{phrase}</mark>
      {text.slice(at + phrase.length)}
    </>
  );
}

/** A call to action: a square solid button, or an outlined one beside it. */
export function Cta({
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
        "h-11 rounded-none px-5 text-[15px] font-medium",
        variant === "outline" &&
          "border-foreground/60 bg-transparent hover:border-foreground",
        className,
      )}
      render={<a href={href} />}
    >
      {children}
    </Button>
  );
}

/** The chip that heads a section: a lime square and a mono uppercase label in a hairline box. */
export function Eyebrow({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <p
      className={cn(
        "inline-flex h-7 items-center gap-2 border px-2.5 font-mono text-[11px] tracking-[0.08em] text-foreground uppercase",
        className,
      )}
    >
      <span aria-hidden="true" className="size-1.5 bg-signal" />
      {children}
    </p>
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
 * A numbered chapter: a hairline, the chapter's chip, a two-tone headline with a short muted
 * description beside it, then the chapter's pictures at full column width.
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
      {name && (
        <Eyebrow>
          {index && <span className="text-muted-foreground">{index}</span>}
          {name}
        </Eyebrow>
      )}
      <div className="mt-8 grid gap-8 lg:grid-cols-[3fr_2fr] lg:items-end lg:gap-16">
        <Headline
          id={`${id}-title`}
          size="lg"
          title={title}
          subtitle={subtitle}
        />
        <div className="flex flex-col items-start gap-6">
          {description && (
            <p className="max-w-md text-pretty text-[17px] leading-relaxed text-muted-foreground">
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
      {children && <div className="mt-14 md:mt-16">{children}</div>}
    </section>
  );
}

export type Texture = "waves" | "ripples" | "folds";

/** A square panel over grayscale texture that holds a product window. */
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
        "relative isolate flex items-center justify-center overflow-hidden bg-stone-100 px-4 py-10 sm:px-10 md:px-16 md:py-16 dark:bg-ink-900",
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
 * A real product screen in a clean frame.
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
      <div className="overflow-hidden rounded-md border border-black/10 shadow-[0_30px_80px_-20px_rgb(0_0_0/0.45)] dark:border-white/10">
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

/**
 * Short points in a row of hairline cells, each opening with its title as a bold lead-in
 * ("Title. Body"), with an optional link.
 */
export function CardTrio({
  cards,
}: {
  cards: { title: string; body: string; href?: string }[];
}) {
  return (
    <ul className="mt-12 grid border-t border-l md:grid-cols-3">
      {cards.map((card) => (
        <li key={card.title} className="border-r border-b p-6">
          <h3 className="inline text-[15px] leading-relaxed text-foreground">
            {card.title}.
          </h3>{" "}
          <p className="inline text-pretty text-[15px] leading-relaxed text-muted-foreground">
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
