import { Activity } from "lucide-react";
import { FadeIn } from "@/components/landing/fade-in";
import { home } from "@/lib/home";
import { HelpCenterMock } from "./mocks/help-center-mock";
import { NumberedPoints } from "./numbered-points";
import { SectionHeading } from "./section-heading";

export function HelpCenterSection({
  index,
  total,
}: {
  index: number;
  total: number;
}) {
  const copy = home.helpCenter;
  return (
    <section
      id="help-center"
      className="scroll-mt-20 px-6 py-20 md:py-32"
      aria-labelledby="help-title"
    >
      <div className="mx-auto w-full max-w-6xl">
        <SectionHeading
          id="help-title"
          index={index}
          total={total}
          eyebrow={copy.eyebrow}
          title={copy.title}
          description={copy.description}
        />
        <div className="mt-12 grid items-start gap-10 md:grid-cols-2 md:gap-16">
          <FadeIn delay={60}>
            <HelpCenterMock />
          </FadeIn>
          <NumberedPoints points={copy.points} />
        </div>
        <p className="mt-8 text-sm text-muted-foreground">
          {copy.apiNote}{" "}
          <a
            href="/api-reference"
            className="text-primary underline underline-offset-4"
          >
            API reference
          </a>
        </p>

        <div className="mt-10 flex items-start gap-4 rounded-xl border bg-card p-6">
          <Activity
            className="mt-0.5 size-5 shrink-0 text-primary"
            aria-hidden="true"
          />
          <div>
            <h3 className="font-medium">{copy.status.title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {copy.status.body}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
