"use client";

import { Check, Minus } from "lucide-react";
import { useState } from "react";
import { type Cell, comparison, tiers } from "@/lib/pricing";
import { cn } from "@/lib/utils";

function Value({ cell }: { cell: Cell }) {
  if (cell === true)
    return (
      <>
        <Check className="mx-auto size-4 md:mx-auto" aria-hidden="true" />
        <span className="sr-only">Included</span>
      </>
    );
  if (cell === false)
    return (
      <>
        <Minus
          className="mx-auto size-4 text-muted-foreground/60"
          aria-hidden="true"
        />
        <span className="sr-only">Not included</span>
      </>
    );
  return <span>{cell}</span>;
}

const priceLine = (index: number) => {
  const tier = tiers[index];
  return tier.price ? `$${tier.price.monthly} / month` : "Custom";
};

// Every feature by tier. From md up it is one table whose header row of plans stays in view
// while you scroll; below that a tier picker shows one plan's column at a time.
export function PricingCompare() {
  const [selected, setSelected] = useState(1);

  return (
    <div>
      <div className="md:hidden">
        <div
          role="group"
          aria-label="Plan to compare"
          className="sticky top-[72px] z-10 -mx-6 grid grid-cols-4 gap-1 border-b bg-background/95 px-6 py-3 backdrop-blur"
        >
          {tiers.map((tier, index) => (
            <button
              key={tier.id}
              type="button"
              aria-pressed={selected === index}
              onClick={() => setSelected(index)}
              className={cn(
                "min-h-11 cursor-pointer rounded-full px-2 text-[13px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                selected === index
                  ? "bg-foreground text-background"
                  : "text-muted-foreground",
              )}
            >
              {tier.name}
            </button>
          ))}
        </div>
        <p className="mt-6 text-[15px]">
          {tiers[selected].name}{" "}
          <span className="text-muted-foreground">{priceLine(selected)}</span>
        </p>
        {comparison.map((group) => (
          <section key={group.id} className="mt-10">
            <h3 className="text-display-sm">{group.title}</h3>
            <dl className="mt-4 border-t">
              {group.rows.map((row) => (
                <div
                  key={row.feature}
                  className="flex items-start justify-between gap-6 border-b py-3.5 text-[14px]"
                >
                  <dt>
                    {row.feature}
                    {row.note && (
                      <span className="mt-0.5 block text-[13px] text-muted-foreground">
                        {row.note}
                      </span>
                    )}
                  </dt>
                  <dd className="max-w-[45%] shrink-0 text-right">
                    <Value cell={row.values[selected]} />
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>

      <table className="hidden w-full table-fixed border-collapse text-[14px] md:table">
        <caption className="sr-only">Every feature in every plan</caption>
        <colgroup>
          <col className="w-[34%]" />
          {tiers.map((tier) => (
            <col key={tier.id} className="w-[16.5%]" />
          ))}
        </colgroup>
        <thead className="sticky top-[72px] z-10 bg-background">
          <tr className="border-b">
            <th
              scope="col"
              className="py-4 text-left font-normal shadow-[inset_0_-1px_0_var(--color-border)]"
            >
              <span className="sr-only">Feature</span>
            </th>
            {tiers.map((tier, index) => (
              <th
                key={tier.id}
                scope="col"
                className="px-3 py-4 text-center align-bottom font-normal shadow-[inset_0_-1px_0_var(--color-border)]"
              >
                <span className="block text-[16px]">{tier.name}</span>
                <span className="mt-0.5 block text-[13px] text-muted-foreground">
                  {priceLine(index)}
                </span>
                <a
                  href={tier.cta.href ?? `#${tier.id}`}
                  className="mt-2 inline-flex min-h-8 items-center rounded-full border px-3 text-[12px] transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {tier.price ? "Start trial" : tier.cta.label}
                  <span className="sr-only"> on {tier.name}</span>
                </a>
              </th>
            ))}
          </tr>
        </thead>
        {comparison.map((group) => (
          <tbody key={group.id}>
            <tr>
              <th
                scope="colgroup"
                colSpan={5}
                className="pt-12 pb-4 text-left text-display-sm font-normal"
              >
                {group.title}
              </th>
            </tr>
            {group.rows.map((row) => (
              <tr key={row.feature} className="border-t">
                <th scope="row" className="py-3.5 pr-6 text-left font-normal">
                  {row.feature}
                  {row.note && (
                    <span className="mt-0.5 block text-[13px] text-muted-foreground">
                      {row.note}
                    </span>
                  )}
                </th>
                {row.values.map((cell, index) => (
                  <td
                    key={tiers[index].id}
                    className="px-3 py-3.5 text-center text-foreground/90"
                  >
                    <Value cell={cell} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}
