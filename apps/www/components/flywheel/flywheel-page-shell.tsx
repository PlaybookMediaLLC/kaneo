import { brand } from "@kaneo/branding";
import { ArrowRight, Check } from "lucide-react";
import type { ReactNode } from "react";
import {
  EditorialCta,
  EditorialHero,
  FrameMarked,
  MetricDotCard,
  PageFaqSection,
  type PageFaqItem,
  SectionEyebrow,
  SectionSplitHeading,
} from "@/components/editorial";
import { Footer } from "@/components/landing/footer";
import { Navbar } from "@/components/landing/navbar";
import type {
  CapabilityBand,
  CapabilityCard,
  FlywheelMetric,
  RelatedRoute,
  SurfaceAvailability,
} from "@/lib/flywheel";
import { links } from "@/lib/home";
import { cn } from "@/lib/utils";

const surfaceBadgeStyle: Record<SurfaceAvailability, string> = {
  UI: "border-foreground/20 bg-background text-foreground",
  "REST API": "border-border bg-background text-muted-foreground",
  "UI + REST API":
    "border-foreground/25 bg-signal/20 text-foreground dark:bg-signal/15",
};

function CapabilityCardView({ card }: { card: CapabilityCard }) {
  return (
    <FrameMarked
      tone="surface"
      className="flex h-full flex-col justify-between p-6"
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="eyebrow-mono">{card.eyebrow}</span>
          <span
            className={cn(
              "border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider",
              surfaceBadgeStyle[card.surface],
            )}
          >
            {card.surface}
          </span>
        </div>
        <h3 className="mt-4 text-lg font-medium leading-snug text-foreground">
          {card.title}
        </h3>
        <p className="mt-2.5 text-[15px] leading-relaxed text-muted-foreground">
          {card.description}
        </p>
        <ul className="mt-5 space-y-2.5 border-t border-border pt-4">
          {card.details.map((detail) => (
            <li
              key={detail}
              className="flex items-start gap-2.5 text-[13px] leading-relaxed text-muted-foreground"
            >
              <Check
                className="mt-0.5 size-3.5 shrink-0 text-foreground"
                aria-hidden="true"
              />
              <span className="min-w-0 break-words">{detail}</span>
            </li>
          ))}
        </ul>
      </div>

      {(card.endpoint || card.href) && (
        <div className="mt-5 flex min-w-0 flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          {card.endpoint ? (
            <code
              title={card.endpoint}
              className="max-w-full truncate font-mono text-[11px] text-muted-foreground"
            >
              {card.endpoint}
            </code>
          ) : (
            <span />
          )}
          {card.href && (
            <a
              href={card.href}
              className="link-quiet inline-flex items-center gap-1.5 text-sm font-medium text-foreground"
            >
              {card.linkLabel ?? "Learn more"}
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      )}
    </FrameMarked>
  );
}

export function CapabilityBandSection({ band }: { band: CapabilityBand }) {
  const gridCols =
    band.cards.length === 2
      ? "md:grid-cols-2"
      : band.cards.length === 4
        ? "md:grid-cols-2"
        : "md:grid-cols-2 lg:grid-cols-3";

  return (
    <section id={band.id} className="border-t border-border py-16 md:py-24">
      <div className="container-site">
        <SectionEyebrow
          left={band.eyebrowLeft}
          right={band.eyebrowRight}
          accent
        />
        <SectionSplitHeading
          className="mt-6"
          lead={band.lead}
          accent={band.accent}
          description={band.description}
          cta={band.cta}
        />
        <div className={cn("mt-10 grid gap-6", gridCols)}>
          {band.cards.map((card) => (
            <CapabilityCardView key={card.title} card={card} />
          ))}
        </div>
      </div>
    </section>
  );
}

export function FlywheelPageShell({
  hero,
  visual,
  metrics,
  beforeBands,
  bands = [],
  afterBands,
  related,
  faqs,
  cta,
}: {
  hero: {
    eyebrow: string;
    title: string;
    highlight?: string;
    description: string;
    badges?: string[];
    primaryCta?: { href: string; label: string };
    secondaryCta?: { href: string; label: string };
  };
  visual?: ReactNode;
  metrics?: FlywheelMetric[];
  beforeBands?: ReactNode;
  bands?: CapabilityBand[];
  afterBands?: ReactNode;
  related?: RelatedRoute[];
  faqs: PageFaqItem[];
  cta?: {
    eyebrow?: string;
    title: string;
    description: string;
    primaryCta?: { href: string; label: string };
    secondaryCta?: { href: string; label: string };
  };
}) {
  const name = brand.name;

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-background text-foreground">
        <EditorialHero
          eyebrow={hero.eyebrow}
          title={hero.title}
          highlight={hero.highlight}
          description={hero.description}
          badges={hero.badges}
          primaryCta={
            hero.primaryCta ?? {
              href: links.signUp,
              label: "Start 14-day trial",
            }
          }
          secondaryCta={
            hero.secondaryCta ?? { href: "/demo", label: "View demo" }
          }
          visual={visual}
        />

        {metrics && metrics.length > 0 && (
          <section className="py-12 md:py-16">
            <div className="container-site">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {metrics.map((metric) => (
                  <MetricDotCard
                    key={metric.label}
                    value={metric.value}
                    label={metric.label}
                    detail={metric.detail}
                    fillRatio={metric.fillRatio}
                  />
                ))}
              </div>
            </div>
          </section>
        )}

        {beforeBands}

        {bands.map((band) => (
          <CapabilityBandSection key={band.id} band={band} />
        ))}

        {afterBands}

        {related && related.length > 0 && (
          <section className="border-t border-border py-16 md:py-20">
            <div className="container-site">
              <SectionEyebrow
                left="CONTINUE THE FLYWHEEL"
                right={`${name.toUpperCase()} PLATFORM`}
              />
              <div className="mt-8 grid gap-5 md:grid-cols-3">
                {related.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    className="group block border border-border bg-stone-50 p-6 transition-colors hover:border-foreground/40 motion-reduce:transition-none dark:bg-ink-900"
                  >
                    <p className="eyebrow-mono">{item.eyebrow}</p>
                    <p className="mt-3 flex items-center justify-between gap-2 text-base font-medium text-foreground">
                      {item.title}
                      <ArrowRight
                        className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground motion-reduce:transition-none"
                        aria-hidden="true"
                      />
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {item.description}
                    </p>
                  </a>
                ))}
              </div>
            </div>
          </section>
        )}

        <PageFaqSection
          items={faqs}
          description={`Verified answers grounded in what ${name} ships today — including clear UI vs. REST API boundaries.`}
        />

        <EditorialCta
          eyebrow={cta?.eyebrow ?? "START IN MINUTES"}
          title={
            cta?.title ??
            `Run a grounded AI agent and shared inbox in one workspace`
          }
          description={
            cta?.description ??
            `Start with a 14-day free trial — AI replies included on every plan, unlimited teammates from Growth up, or bring your own model key for $0 uncounted replies.`
          }
          primaryCta={cta?.primaryCta}
          secondaryCta={cta?.secondaryCta}
        />
      </main>
      <Footer />
    </>
  );
}
