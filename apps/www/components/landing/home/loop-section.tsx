import { FadeIn } from "@/components/landing/fade-in";
import { home } from "@/lib/home";
import { RoadmapMock } from "./mocks/roadmap-mock";
import { SectionHeading } from "./section-heading";

// Stands where Chatwoot puts voice: the support-to-shipped loop is what we have and they don't.
export function LoopSection({
  index,
  total,
}: {
  index: number;
  total: number;
}) {
  const copy = home.loop;
  return (
    <section
      id="feedback"
      className="scroll-mt-20 px-6 py-20 md:py-32"
      aria-labelledby="loop-title"
    >
      <div className="mx-auto w-full max-w-6xl">
        <SectionHeading
          id="loop-title"
          index={index}
          total={total}
          eyebrow={copy.eyebrow}
          title={copy.title}
          description={copy.description}
        />
        <ol className="mt-12 grid gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-5">
          {copy.steps.map((step, stepIndex) => (
            <li key={step.label} className="bg-background p-5">
              <p className="font-mono text-[11px] text-primary">
                {String(stepIndex + 1).padStart(2, "0")}
              </p>
              <h3 className="mt-3 text-sm font-medium">{step.label}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {step.body}
              </p>
            </li>
          ))}
        </ol>
        <FadeIn delay={60} className="mt-10">
          <RoadmapMock />
        </FadeIn>
      </div>
    </section>
  );
}
