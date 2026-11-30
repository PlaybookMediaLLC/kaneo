import { FadeIn } from "@/components/landing/fade-in";
import { home } from "@/lib/home";
import { AssistantMock } from "./mocks/assistant-mock";
import { NumberedPoints } from "./numbered-points";
import { SectionHeading } from "./section-heading";

export function AssistantSection({
  index,
  total,
}: {
  index: number;
  total: number;
}) {
  const copy = home.assistant;
  return (
    <section
      id="assistant"
      className="scroll-mt-20 px-6 py-20 md:py-32"
      aria-labelledby="assistant-title"
    >
      <div className="mx-auto w-full max-w-6xl">
        <SectionHeading
          id="assistant-title"
          index={index}
          total={total}
          eyebrow={copy.eyebrow}
          title={copy.title}
          description={copy.description}
        />
        <div className="mt-12 grid items-start gap-10 md:grid-cols-2 md:gap-16">
          <NumberedPoints points={copy.points} />
          <FadeIn delay={80}>
            <AssistantMock />
          </FadeIn>
        </div>
        <ul className="mt-16 grid gap-px overflow-hidden rounded-xl border bg-border md:grid-cols-3">
          {copy.cards.map((card) => (
            <li key={card.title} className="bg-background p-6">
              <h3 className="font-medium">{card.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {card.body}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
