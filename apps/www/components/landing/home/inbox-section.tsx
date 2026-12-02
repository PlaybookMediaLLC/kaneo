import { FadeIn } from "@/components/landing/fade-in";
import { home } from "@/lib/home";
import { InboxMock } from "./mocks/inbox-mock";
import { NumberedPoints } from "./numbered-points";
import { SectionHeading } from "./section-heading";

export function InboxSection({
  index,
  total,
}: {
  index: number;
  total: number;
}) {
  const copy = home.inbox;
  return (
    <section
      id="inbox"
      className="scroll-mt-20 px-6 py-20 md:py-32"
      aria-labelledby="inbox-title"
    >
      <div className="mx-auto w-full max-w-6xl">
        <SectionHeading
          id="inbox-title"
          index={index}
          total={total}
          eyebrow={copy.eyebrow}
          title={copy.title}
          description={copy.description}
        />
        <FadeIn delay={60} className="mt-12">
          <InboxMock />
        </FadeIn>
        <div className="mt-12 grid items-start gap-10 md:grid-cols-[1.1fr_1fr] md:gap-16">
          <NumberedPoints points={copy.points} />
          <pre className="whitespace-pre-wrap break-words rounded-xl bg-graphite-900 p-5 font-mono text-[13px] leading-relaxed text-paper-50 dark:bg-graphite-950">
            <code>{copy.code}</code>
          </pre>
        </div>
      </div>
    </section>
  );
}
