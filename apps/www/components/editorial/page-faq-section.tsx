import { JsonLd } from "@/components/landing/json-ld";
import { cn } from "@/lib/utils";

export type PageFaqItem = {
  question: string;
  answer: string;
};

export function PageFaqSection({
  id = "faq",
  title = "FAQs",
  description,
  items,
  includeJsonLd = true,
  className,
}: {
  id?: string;
  title?: string;
  description?: string;
  items: PageFaqItem[];
  includeJsonLd?: boolean;
  className?: string;
}) {
  if (items.length === 0) return null;

  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };

  return (
    <section
      aria-labelledby={id}
      className={cn("border-t border-border py-16 md:py-24", className)}
    >
      {includeJsonLd && <JsonLd data={faqLd} />}
      <div className="container-site">
        <div className="grid gap-10 md:grid-cols-[0.42fr_1fr] md:gap-16">
          <div className="min-w-0 md:sticky md:top-24 md:self-start">
            <h2 id={id} className="text-display-sm md:text-display-md">
              {title}
            </h2>
            {description && (
              <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted-foreground">
                {description}
              </p>
            )}
          </div>
          <div className="min-w-0 divide-y divide-border border-y border-border">
            {items.map((item, idx) => (
              <details
                key={item.question}
                open={idx === 0}
                className="group py-5"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[16px] font-medium text-foreground marker:hidden [&::-webkit-details-marker]:hidden">
                  <span>{item.question}</span>
                  <span
                    aria-hidden="true"
                    className="shrink-0 font-mono text-lg leading-none text-muted-foreground transition-transform group-open:rotate-45 motion-reduce:transition-none"
                  >
                    +
                  </span>
                </summary>
                <p className="mt-3.5 max-w-2xl break-words text-[15px] leading-relaxed text-muted-foreground">
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
