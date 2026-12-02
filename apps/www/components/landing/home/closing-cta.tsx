import { Cta, Headline, MediaPanel } from "@/components/landing/stage";
import { track } from "@/lib/analytics";
import { home, links } from "@/lib/home";

// The last word on every marketing page, after unkey.com: the promise in two lines over soft
// grayscale light, with the two ways in under it.
export function ClosingCta() {
  const copy = home.closing;
  return (
    <section
      aria-labelledby="closing-title"
      className="container-site border-t py-20 md:py-28"
    >
      <MediaPanel
        texture="folds"
        className="justify-start px-6 py-12 sm:px-10 md:px-14 md:py-16"
      >
        {/* Keeps the left side dark enough for the headline over the light. */}
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-gradient-to-r from-stone-100 via-stone-100/80 to-transparent dark:from-ink-900 dark:via-ink-900/80"
        />
        <div className="flex min-h-72 flex-col justify-between gap-12">
          <Headline
            id="closing-title"
            size="lg"
            title={copy.title}
            subtitle={copy.subtitle}
            className="max-w-2xl"
          />
          <div className="flex flex-wrap items-center gap-3">
            <Cta href={links.signUp} className={track("Start free", "closing")}>
              {copy.primaryCta}
            </Cta>
            <Cta
              href="/demo"
              variant="outline"
              className={track("Talk to us", "closing")}
            >
              {copy.secondaryCta}
            </Cta>
          </div>
        </div>
      </MediaPanel>
    </section>
  );
}
