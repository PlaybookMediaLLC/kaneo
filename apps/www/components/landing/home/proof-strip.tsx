import {
  ArrowUpRight,
  Layers,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { home } from "@/lib/home";
import { IconTile, type TileIcon } from "./icon-tile";

const icons: TileIcon[] = [Layers, Sparkles, LockKeyhole, ShieldCheck];

// Facts a visitor can check today, in the slot where customer logos go once we may show them.
export function ProofStrip() {
  const copy = home.proof;
  return (
    <section aria-labelledby="proof-title" className="px-6 py-8 md:px-10">
      <div className="flex items-baseline justify-between gap-4">
        <p id="proof-title" className="label-muted">
          {copy.title}
        </p>
        <a
          href="/security"
          className="inline-flex items-center gap-1 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          {copy.cta}
          <ArrowUpRight className="size-3" aria-hidden="true" />
        </a>
      </div>
      <ul className="mt-5 grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
        {copy.items.map((item, i) => (
          <li key={item.title} className="flex gap-3">
            <IconTile icon={icons[i]} tone="muted" size="md" />
            <div>
              <p className="text-[15px] font-medium leading-snug">
                {item.title}
              </p>
              <p className="mt-0.5 text-[14px] leading-snug text-muted-foreground">
                {item.body}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
