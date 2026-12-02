import { home } from "@/lib/home";

// Facts a visitor can check today, as a row of hairline cells that open with a bold lead-in
// (after unkey.com). Customer logos go here once we may show them.
export function ProofStrip() {
  const copy = home.proof;
  return (
    <section aria-labelledby="proof-title">
      <h2 id="proof-title" className="sr-only">
        {copy.title}
      </h2>
      <ul className="grid border-t border-l sm:grid-cols-2 lg:grid-cols-4">
        {copy.items.map((item) => (
          <li key={item.title} className="border-r border-b p-6">
            <p className="text-pretty text-[15px] leading-relaxed text-muted-foreground">
              <span className="text-foreground">{item.title}.</span> {item.body}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
