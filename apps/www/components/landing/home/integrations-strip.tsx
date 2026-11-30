import { home } from "@/lib/home";

// Text wordmarks, not logos: third-party marks need brand asset review first (REDESIGN_PLAN.md §0).
export function IntegrationsStrip() {
  const copy = home.integrations;
  return (
    <section className="px-6 py-12" aria-labelledby="integrations-title">
      <div className="mx-auto w-full max-w-6xl text-center">
        <h2 id="integrations-title" className="text-sm text-muted-foreground">
          {copy.title}
        </h2>
        <ul className="mx-auto mt-6 flex max-w-4xl flex-wrap justify-center gap-x-8 gap-y-3">
          {copy.names.map((name) => (
            <li
              key={name}
              className="text-base font-medium tracking-tight text-slate-600 dark:text-slate-400"
            >
              {name}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
