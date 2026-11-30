import { FadeIn } from "@/components/landing/fade-in";

type SectionHeadingProps = {
  id: string;
  index: number;
  total: number;
  eyebrow: string;
  title: string;
  description?: string;
};

// Numbered mono eyebrow ("02 / 08 · INBOX") gives the page a visible spine.
export function SectionHeading({
  id,
  index,
  total,
  eyebrow,
  title,
  description,
}: SectionHeadingProps) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return (
    <FadeIn className="max-w-2xl">
      <p className="inline-flex items-center gap-2 rounded-full border px-2.5 py-1 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
        <span>
          {pad(index)} / {pad(total)}
        </span>
        <span aria-hidden="true">·</span>
        <span>{eyebrow}</span>
      </p>
      <h2
        id={id}
        className="mt-5 text-balance text-3xl font-medium tracking-[-0.02em] md:text-[44px] md:leading-[1.08]"
      >
        {title}
      </h2>
      {description && (
        <p className="mt-4 max-w-xl text-pretty text-base leading-relaxed text-muted-foreground md:text-lg">
          {description}
        </p>
      )}
    </FadeIn>
  );
}
