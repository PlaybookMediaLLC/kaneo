import {
  Activity,
  ArrowUpRight,
  BookOpen,
  Bot,
  Inbox,
  Lightbulb,
  type LucideIcon,
  Map as MapIcon,
  MessageCircle,
  SquareKanban,
} from "lucide-react";
import type { ReactNode } from "react";
import { vignettes } from "@/components/landing/vignettes/registry";
import {
  AppWindow,
  ArrowLink,
  CardTrio,
  Chapter,
  Headline,
  MediaPanel,
  PillCta,
} from "@/components/landing/stage";
import { track } from "@/lib/analytics";
import { home, links } from "@/lib/home";
import { productPages, productPath } from "@/lib/features";
import { tiers } from "@/lib/pricing";
import { cn } from "@/lib/utils";
import { screenshots } from "@/lib/screenshots";
import { type ScreenshotSource, Shot } from "./kit";
import { TourDialog } from "./tour-dialog";

// The homepage, top to bottom. Every claim comes from lib/home.ts, which maps to shipped code.

export function Hero() {
  const copy = home.hero;
  const products = productPages.map((page) => ({
    label: page.name,
    href: productPath(page.slug),
  }));
  return (
    <section className="pt-10 pb-20 md:pt-20 md:pb-28">
      <div className="flex flex-col items-start gap-10">
        <Headline
          as="h1"
          size="lg"
          title={copy.title}
          subtitle={copy.titleAccent}
          className="max-w-4xl"
        />
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <PillCta href={links.signUp} className={track("Start free", "hero")}>
            {copy.primaryCta}
          </PillCta>
          <ArrowLink href="/demo" className={track("Talk to us", "hero")}>
            {home.closing.secondaryCta}
          </ArrowLink>
        </div>
        <p className="text-[14px] text-muted-foreground">
          {copy.note} {copy.proof.join(". ")}.
        </p>
      </div>
      {/* The product, large and whole: sidebar, inbox, the full thread down to the composer and
          the customer panel with its AI summary. Phones show the thread column alone, ending
          after the customer's last message. */}
      <MediaPanel
        texture="waves"
        priority
        className="mt-16 px-3 py-8 sm:px-8 sm:py-12 md:mt-20 md:px-14 md:py-16"
      >
        <figure className="mx-auto w-full max-w-[1120px]">
          <div className="overflow-hidden rounded-xl border border-black/10 shadow-[0_40px_100px_-30px_rgb(0_0_0/0.55)] dark:border-white/10">
            <Shot
              shot={screenshots.inbox}
              crop={{ x: 0.389, y: 0, zoom: 2.353 }}
              ratio="aspect-[119/115]"
              // Same file as the desktop shot, so both preloads are one download.
              priority
              className="rounded-none shadow-none ring-0 md:hidden"
            />
            <Shot
              shot={screenshots.inbox}
              priority
              className="hidden rounded-none shadow-none ring-0 md:block"
            />
          </div>
          <figcaption className="mt-4 text-center text-[13px] text-foreground/60">
            Sample data
          </figcaption>
        </figure>
      </MediaPanel>
      <div className="mt-14 grid gap-10 md:mt-16 lg:grid-cols-3 lg:gap-12">
        <Headline
          as="h2"
          size="sm"
          title={copy.lead}
          subtitle={copy.leadMuted}
          className="max-w-2xl lg:col-span-2"
        />
        <div className="flex flex-col gap-8">
          <nav aria-label={copy.productLabel}>
            <p className="text-[15px] text-muted-foreground">
              {copy.productLabel}
            </p>
            <ul className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1.5">
              {products.map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    className="text-[16px] text-foreground transition-colors hover:text-muted-foreground"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <TourDialog />
        </div>
      </div>
    </section>
  );
}

export function WhyRow() {
  const copy = home.why;
  const founder = home.founder;
  return (
    <section
      aria-labelledby="why-title"
      className="grid gap-12 border-t py-20 md:py-28 lg:grid-cols-2 lg:gap-6"
    >
      <Headline id="why-title" title={copy.title} subtitle={copy.subtitle} />
      <figure className="flex flex-col gap-6">
        <blockquote className="text-pretty text-display-sm">
          “{founder.intro}”
        </blockquote>
        <figcaption className="text-[14px] text-muted-foreground">
          {founder.signature}, {founder.role}
        </figcaption>
      </figure>
    </section>
  );
}

// The feedback loop leads: it is the thing other support tools don't do (REDESIGN_PLAN.md D3).
export function Chapters() {
  const inbox = home.inbox;
  const assistant = home.assistant;
  const help = home.helpCenter;
  const loop = home.loop;
  const security = home.security;
  return (
    <>
      <Chapter
        id="feedback"
        index="01"
        name={loop.eyebrow}
        title={loop.title}
        subtitle={loop.subtitle}
        description={loop.description}
        cta={
          <ArrowLink href="/product/roadmap-changelog">
            Explore feedback and the roadmap
          </ArrowLink>
        }
      >
        <MediaPanel texture="ripples">
          <AppWindow
            label="Roadmap"
            shot={screenshots.feedback}
            crop={{ x: 0.2, y: 0, zoom: 1.25 }}
          />
        </MediaPanel>
        <ol className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {loop.steps.map((step, i) => (
            <li key={step.label} className="rounded-2xl border bg-card p-5">
              <p className="font-mono text-[12px] text-muted-foreground tabular-nums">
                {i + 1} {step.label.toUpperCase()}
              </p>
              <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
                {step.body}
              </p>
            </li>
          ))}
        </ol>
      </Chapter>

      <Chapter
        id="inbox"
        index="02"
        name={inbox.eyebrow}
        title={inbox.title}
        subtitle={inbox.subtitle}
        description={inbox.description}
        cta={<ArrowLink href="/product/inbox">Explore the inbox</ArrowLink>}
      >
        <MediaPanel texture="waves">
          <AppWindow
            label="Conversation"
            shot={screenshots.inbox}
            crop={screenshots.inbox.focus}
          />
        </MediaPanel>
        <CardTrio cards={home.workflows.cards} />
        <p className="mt-10 text-[14px] text-muted-foreground">
          {home.workflows.apiNote}{" "}
          <a href="/api-reference" className="text-foreground link-quiet">
            API reference
          </a>
        </p>
      </Chapter>

      <Chapter
        id="assistant"
        index="03"
        name={assistant.eyebrow}
        title={assistant.title}
        subtitle={assistant.subtitle}
        description={assistant.description}
        cta={<ArrowLink href="/product/ai">Explore the assistant</ArrowLink>}
      >
        <MediaPanel texture="folds">
          <AppWindow
            label="Autopilot"
            shot={screenshots.assistant}
            crop={{ x: 0.205, y: 0, zoom: 1.3 }}
            ratio="aspect-[16/8]"
          />
        </MediaPanel>
        <CardTrio cards={assistant.cards} />
      </Chapter>

      <Chapter
        id="help-center"
        index="04"
        name={help.eyebrow}
        title={help.title}
        subtitle={help.subtitle}
        description={help.description}
        cta={
          <ArrowLink href="/product/help-center">
            Explore the help center
          </ArrowLink>
        }
      >
        <MediaPanel texture="ripples">
          <AppWindow
            label="Help center"
            shot={screenshots.helpCenter}
            crop={{ x: 0.135, y: 0, zoom: 1.42 }}
          />
        </MediaPanel>
        <CardTrio
          cards={[
            ...help.points.slice(0, 2),
            {
              title: help.status.title,
              body: help.status.body,
              href: "/product/status",
            },
          ]}
        />
      </Chapter>

      <Chapter
        id="security"
        index="05"
        name={security.eyebrow}
        title={security.title}
        subtitle={security.subtitle}
        description={security.description}
        cta={<ArrowLink href="/security">{security.cta}</ArrowLink>}
      >
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {security.trust.map((item, i) => (
            <li
              key={item}
              className="flex min-h-36 flex-col justify-between rounded-2xl border bg-card p-5"
            >
              <span className="font-mono text-[12px] text-muted-foreground tabular-nums">
                {String(i + 1).padStart(2, "0")}
              </span>
              <span className="text-[17px]">{item}</span>
            </li>
          ))}
        </ul>
      </Chapter>
    </>
  );
}

// The bento: one card per product, each with the line from its product page and a real picture
// of it. Screenshot frames start inside the card and run off its right and bottom edges, so the
// cut reads as the window continuing, not as a broken crop.
type Tile = {
  slug: string;
  icon: LucideIcon;
  span: string;
  visual: ReactNode;
  channels?: { label: string; href: string }[];
};

// Narrow cards use each screenshot's close framing (its `focus`), so the UI reads at card size.
function TileShot({
  shot,
  crop = shot.focus ?? { x: 0, y: 0, zoom: 1 },
  mobileCrop,
}: {
  shot: ScreenshotSource;
  crop?: { x: number; y: number; zoom: number };
  /** A closer framing below md, where a wide card is only phone-wide. Same file, one download. */
  mobileCrop?: { x: number; y: number; zoom: number };
}) {
  const frame =
    "rounded-none rounded-tl-lg shadow-[0_20px_50px_-20px_rgb(0_0_0/0.5)] ring-1 ring-foreground/10";
  return (
    <div className="relative mt-8 h-56 overflow-hidden sm:h-64">
      <div className="absolute top-0 left-6 w-[150%] transition-transform duration-300 group-hover:-translate-y-1.5 motion-reduce:transition-none sm:left-8 md:w-[135%]">
        {mobileCrop && (
          <Shot
            shot={shot}
            crop={mobileCrop}
            ratio="aspect-[16/10]"
            className={cn(frame, "md:hidden")}
          />
        )}
        <Shot
          shot={shot}
          crop={crop}
          ratio="aspect-[16/10]"
          className={cn(frame, mobileCrop && "hidden md:block")}
        />
      </div>
    </div>
  );
}

const tiles: Tile[] = [
  {
    slug: "inbox",
    icon: Inbox,
    span: "md:col-span-2 lg:col-span-4",
    // The conversation list and the open thread, from the list's left edge.
    visual: (
      <TileShot
        shot={screenshots.inbox}
        crop={{ x: 0.174, y: 0, zoom: 1.4 }}
        mobileCrop={{ x: 0.174, y: 0, zoom: 2.4 }}
      />
    ),
    channels: [
      { label: "Chat", href: "/product/widget" },
      { label: "Email", href: "/product/inbox" },
      { label: "Customer portal", href: "/product/inbox" },
      { label: "GitHub issues", href: "/product/inbox" },
    ],
  },
  {
    slug: "ai",
    icon: Bot,
    span: "lg:col-span-2",
    visual: <TileShot shot={screenshots.assistant} />,
  },
  {
    slug: "help-center",
    icon: BookOpen,
    span: "lg:col-span-2",
    visual: <TileShot shot={screenshots.helpCenter} />,
  },
  {
    slug: "status",
    icon: Activity,
    span: "lg:col-span-2",
    visual: <TileShot shot={screenshots.status} />,
  },
  {
    slug: "feedback",
    icon: Lightbulb,
    span: "lg:col-span-2",
    visual: <TileShot shot={screenshots.feedback} />,
  },
  {
    slug: "widget",
    icon: MessageCircle,
    span: "lg:col-span-2",
    visual: (
      <div className="mt-8 flex h-56 items-start justify-center overflow-hidden px-6 pt-5 transition-transform duration-300 group-hover:-translate-y-1.5 motion-reduce:transition-none sm:h-64">
        {vignettes["brand-widget"]}
      </div>
    ),
  },
  {
    slug: "roadmap-changelog",
    icon: MapIcon,
    span: "lg:col-span-2",
    visual: <TileShot shot={screenshots.changelog} />,
  },
  {
    slug: "projects",
    icon: SquareKanban,
    span: "lg:col-span-2",
    // A touch left of the board's own focus, so the Tasks tab isn't cut.
    visual: (
      <TileShot shot={screenshots.board} crop={{ x: 0.14, y: 0.04, zoom: 2 }} />
    ),
  },
];

export function CapabilityGrid() {
  const copy = home.capabilities;
  return (
    <section
      aria-labelledby="capabilities-title"
      className="border-t py-20 md:py-28"
    >
      <Headline
        id="capabilities-title"
        title={copy.title}
        subtitle={copy.subtitle}
      />
      <ul className="mt-14 grid gap-3 md:grid-cols-2 lg:grid-cols-6">
        {tiles.map((tile) => {
          const page = productPages.find((item) => item.slug === tile.slug);
          if (!page) return null;
          const Icon = tile.icon;
          const href = productPath(page.slug);
          return (
            <li
              key={tile.slug}
              className={cn(
                "group relative flex flex-col overflow-hidden rounded-xl border bg-card transition-colors hover:border-foreground/25",
                tile.span,
              )}
            >
              <div className="flex flex-col gap-3 px-6 pt-6 sm:px-8 sm:pt-8">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="flex items-center gap-3 text-[17px] font-normal">
                    <span className="grid size-8 place-items-center rounded-lg border bg-background">
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    {/* The whole card is the link; the channel chips sit above it. */}
                    <a
                      href={href}
                      className="after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-ring"
                    >
                      {page.name}
                    </a>
                  </h3>
                  <ArrowUpRight
                    className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground motion-reduce:transition-none"
                    aria-hidden="true"
                  />
                </div>
                <p className="max-w-md text-[15px] leading-relaxed text-muted-foreground">
                  {page.description}
                </p>
                {tile.channels && (
                  <ul className="relative z-10 flex flex-wrap gap-2 pt-1">
                    {tile.channels.map((channel) => (
                      <li key={channel.label}>
                        <a
                          href={channel.href}
                          className="inline-flex h-7 items-center rounded-full border bg-background px-3 text-[13px] text-muted-foreground transition-colors hover:text-foreground"
                        >
                          {channel.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="mt-auto">{tile.visual}</div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function PricingTeaser() {
  const copy = home.pricing;
  return (
    <section
      aria-labelledby="pricing-title"
      className="border-t py-20 md:py-28"
    >
      <div className="grid gap-12 lg:grid-cols-2 lg:gap-6">
        <div className="flex flex-col items-start gap-8">
          <Headline
            id="pricing-title"
            title={copy.title}
            subtitle={copy.subtitle}
          />
          <ArrowLink href="/pricing">{copy.cta}</ArrowLink>
        </div>
        <ul className="grid gap-3">
          {tiers.map((tier) => (
            <li key={tier.id}>
              <a
                href={`/pricing#${tier.id}`}
                className="flex flex-col gap-2 rounded-2xl border bg-card p-6 transition-colors hover:border-foreground/30 sm:flex-row sm:items-baseline sm:justify-between"
              >
                <div>
                  <p className="text-[17px]">{tier.name}</p>
                  <p className="mt-1 max-w-sm text-[14px] text-muted-foreground">
                    {tier.aiReplies === "Custom"
                      ? "Custom AI volume, your own instance and SSO"
                      : `${tier.aiReplies} AI replies a month, ${tier.members.toLowerCase()}`}
                  </p>
                </div>
                <p className="shrink-0 text-display-sm tabular-nums">
                  {tier.price ? `$${tier.price.monthly}` : "Custom"}{" "}
                  {tier.price && (
                    <span className="text-[14px] text-muted-foreground">
                      / month
                    </span>
                  )}
                </p>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
