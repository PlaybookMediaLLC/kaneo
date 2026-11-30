import { testimonials } from "@/lib/testimonials";

// Chatwoot's "What our customers say" slot. Renders nothing until real, attributed quotes exist.
export function Testimonials() {
  if (testimonials.length === 0) return null;
  return (
    <section
      className="px-6 py-20 md:py-28"
      aria-labelledby="testimonials-title"
    >
      <div className="mx-auto w-full max-w-6xl">
        <h2
          id="testimonials-title"
          className="text-3xl font-medium tracking-[-0.02em] md:text-[44px]"
        >
          What teams say
        </h2>
        <ul className="mt-10 grid gap-4 md:grid-cols-3">
          {testimonials.map((item) => (
            <li
              key={item.name}
              className="flex flex-col rounded-xl border bg-card p-6"
            >
              <blockquote className="text-pretty leading-relaxed">
                “{item.quote}”
              </blockquote>
              <p className="mt-auto pt-6 text-sm">
                <span className="font-medium">{item.name}</span>
                <span className="text-muted-foreground"> · {item.role}</span>
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
