// Shows: the messenger widget takes your colors and logo, with chat, help articles and feedback in one embed.
// Code: apps/web/src/quills/pages/settings-conversations-widget
import { ChevronRight, MessageCircle, Palette, Send } from "lucide-react";
import { cn } from "@/lib/utils";
import { vignette } from "@/lib/vignettes";
import { Callout } from "./callout";
import { surface } from "./surface";

export function BrandWidget() {
  const copy = vignette.widget;
  return (
    <div className="relative mx-auto w-full max-w-72 pb-6">
      <Callout className="-top-3 -right-1 sm:-right-8">
        <Palette className="size-3" aria-hidden="true" />
        {copy.callout}
      </Callout>
      <div className={cn(surface, "overflow-hidden")}>
        <div className="bg-emerald-700 px-4 pt-4 pb-5 text-paper-50">
          <p className="flex items-center gap-2 text-[13px] font-semibold">
            <span className="grid size-6 place-items-center rounded-md bg-paper-50 text-[12px] font-bold text-emerald-800">
              {copy.company.charAt(0)}
            </span>
            {copy.company}
          </p>
          <p className="mt-4 text-lg leading-tight font-semibold tracking-[-0.02em]">
            {copy.greeting}
            <span className="block font-medium">{copy.subtitle}</span>
          </p>
        </div>
        <p className="mx-3 mt-3 flex items-center justify-between rounded-full px-3 py-2 text-[12px] text-muted-foreground ring-1 ring-foreground/10">
          {copy.placeholder}
          <Send className="size-3.5" aria-hidden="true" />
        </p>
        <ul className="space-y-1.5 p-3">
          {copy.actions.map((action) => (
            <li
              key={action}
              className="flex items-center justify-between rounded-lg px-3 py-2 text-[13px] font-medium ring-1 ring-foreground/10"
            >
              {action}
              <ChevronRight
                className="size-3.5 text-muted-foreground"
                aria-hidden="true"
              />
            </li>
          ))}
        </ul>
      </div>
      <span
        aria-hidden="true"
        className="absolute right-0 bottom-0 grid size-11 translate-x-1/3 place-items-center rounded-full bg-emerald-700 text-paper-50 shadow-raised"
      >
        <MessageCircle className="size-5" />
      </span>
    </div>
  );
}
