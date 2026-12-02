import { ChevronDown } from "lucide-react";

// Native disclosure rows for questions and answers; pair with faqJsonLd for search.
export function FaqList({
  faq,
}: {
  faq: { question: string; answer: string }[];
}) {
  return (
    <div className="border-t">
      {faq.map((entry) => (
        <details key={entry.question} className="group border-b">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-[17px] font-medium marker:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
            {entry.question}
            <ChevronDown
              className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none"
              aria-hidden="true"
            />
          </summary>
          <p className="pb-5 text-[15px] leading-relaxed text-muted-foreground">
            {entry.answer}
          </p>
        </details>
      ))}
    </div>
  );
}
