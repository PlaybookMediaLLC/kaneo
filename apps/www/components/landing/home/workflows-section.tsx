import { home } from "@/lib/home";
import { SectionHeading } from "./section-heading";

export function WorkflowsSection({
  index,
  total,
}: {
  index: number;
  total: number;
}) {
  const copy = home.workflows;
  return (
    <section
      id="workflows"
      className="scroll-mt-20 px-6 py-20 md:py-32"
      aria-labelledby="workflows-title"
    >
      <div className="mx-auto w-full max-w-6xl">
        <SectionHeading
          id="workflows-title"
          index={index}
          total={total}
          eyebrow={copy.eyebrow}
          title={copy.title}
        />
        <ul className="mt-12 grid gap-4 md:grid-cols-3">
          {copy.cards.map((card) => (
            <li key={card.tag} className="rounded-xl border bg-card p-6">
              <p className="font-mono text-[11px] uppercase tracking-wider text-primary">
                {card.tag}
              </p>
              <h3 className="mt-4 text-lg font-medium tracking-tight">
                {card.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {card.body}
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-sm text-muted-foreground">
          {copy.apiNote}{" "}
          <a
            href="/api-reference"
            className="text-primary underline underline-offset-4"
          >
            API reference
          </a>
        </p>
      </div>
    </section>
  );
}
