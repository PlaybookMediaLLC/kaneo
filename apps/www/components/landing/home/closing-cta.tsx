import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { home, links } from "@/lib/home";

export function ClosingCta() {
  const copy = home.closing;
  return (
    <section className="px-6 pb-24" aria-labelledby="closing-title">
      <div className="mx-auto flex w-full max-w-6xl flex-col items-start justify-between gap-8 rounded-2xl bg-indigo-600 p-10 text-paper-50 md:flex-row md:items-center md:p-14 dark:bg-indigo-800">
        <h2
          id="closing-title"
          className="max-w-xl text-balance text-3xl font-medium tracking-[-0.02em] md:text-4xl"
        >
          {copy.title}
        </h2>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button
            size="lg"
            className="h-12 gap-2 bg-paper-50 px-5 text-graphite-900 hover:bg-stone-100"
            render={<a href={links.signUp} />}
          >
            {copy.primaryCta}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
          <Button
            size="lg"
            variant="ghost"
            className="h-12 px-5 text-paper-50 hover:bg-indigo-700 hover:text-paper-50"
            render={<a href="/demo" />}
          >
            {copy.secondaryCta}
          </Button>
        </div>
      </div>
    </section>
  );
}
