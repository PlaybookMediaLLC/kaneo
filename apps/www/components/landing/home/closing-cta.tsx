import { ArrowLink, Headline, PillCta } from "@/components/landing/stage";
import { track } from "@/lib/analytics";
import { home, links } from "@/lib/home";

// The last word on every marketing page: the promise in two lines and the two ways in.
export function ClosingCta() {
  const copy = home.closing;
  return (
    <section
      aria-labelledby="closing-title"
      className="container-site border-t py-24 md:py-32"
    >
      <div className="flex flex-col items-center gap-10 text-center">
        <Headline
          id="closing-title"
          size="xl"
          title={copy.title}
          subtitle={copy.subtitle}
        />
        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
          <PillCta
            href={links.signUp}
            className={track("Start free", "closing")}
          >
            {copy.primaryCta}
          </PillCta>
          <ArrowLink href="/demo" className={track("Talk to us", "closing")}>
            {copy.secondaryCta}
          </ArrowLink>
        </div>
      </div>
    </section>
  );
}
