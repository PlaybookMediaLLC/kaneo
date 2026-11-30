import { GithubIcon } from "@/components/icons/github-icon";
import { Button } from "@/components/ui/button";
import { home, links } from "@/lib/home";
import { SectionHeading } from "./section-heading";

export function OpenSourceSection({
  index,
  total,
}: {
  index: number;
  total: number;
}) {
  const copy = home.openSource;
  return (
    <section
      id="open-source"
      className="scroll-mt-20 px-6 py-20 md:py-32"
      aria-labelledby="open-source-title"
    >
      <div className="mx-auto grid w-full max-w-6xl items-start gap-12 md:grid-cols-2 md:gap-16">
        <div>
          <SectionHeading
            id="open-source-title"
            index={index}
            total={total}
            eyebrow={copy.eyebrow}
            title={copy.title}
            description={copy.description}
          />
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button
              size="lg"
              variant="outline"
              className="h-11 gap-2"
              render={<a href={links.github} />}
            >
              <GithubIcon className="size-4" />
              {copy.primaryCta}
            </Button>
            <Button
              size="lg"
              variant="ghost"
              className="h-11"
              render={<a href={links.selfHost} />}
            >
              {copy.secondaryCta}
            </Button>
          </div>
          <ul className="mt-10 flex flex-wrap gap-2">
            {copy.trust.map((item) => (
              <li
                key={item}
                className="rounded-full border px-3 py-1 text-xs text-muted-foreground"
              >
                {item}
              </li>
            ))}
          </ul>
        </div>
        <div className="space-y-4">
          <pre className="whitespace-pre-wrap break-words rounded-xl bg-graphite-900 p-5 font-mono text-[13px] leading-relaxed text-paper-50 dark:bg-graphite-950">
            <code>
              {
                "$ cp .env.sample .env\n$ # set POSTGRES_PASSWORD and AUTH_SECRET in .env\n$ docker compose up -d\n$ open http://localhost:5173"
              }
            </code>
          </pre>
          <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-xl border bg-border">
            {copy.facts.map((fact) => (
              <div key={fact.label} className="flex flex-col bg-background p-4">
                <dt className="text-xs leading-snug text-muted-foreground">
                  {fact.label}
                </dt>
                <dd className="order-first text-2xl font-medium tracking-tight">
                  {fact.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
