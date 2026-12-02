// Shows: who else is viewing a conversation, and a warning when a teammate is already replying.
// Code: apps/web/src/quills/ui/inbox/reply-guardrail-banner.tsx
import { Eye } from "lucide-react";
import { cn } from "@/lib/utils";
import { vignette } from "@/lib/vignettes";
import { Initials } from "./initials";
import { surface } from "./surface";

export function ReplyGuardrail() {
  const copy = vignette.guardrail;
  return (
    <div className={cn(surface, "space-y-2.5 p-3")}>
      <p className="flex items-center gap-2 text-[12px] text-muted-foreground">
        <span className="flex -space-x-0.5">
          <Initials
            initials={copy.teammate}
            className="bg-violet-100 dark:bg-violet-500/20"
          />
          <Initials initials={vignette.alex.initials} />
        </span>
        {copy.viewing}
      </p>
      <p className="flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-[12px] font-medium text-amber-900 ring-1 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-200 dark:ring-amber-500/30">
        <Eye className="size-3.5 shrink-0" aria-hidden="true" />
        {copy.replying}
      </p>
      <p className="rounded-lg px-3 py-2.5 text-[12px] text-muted-foreground ring-1 ring-foreground/10">
        {copy.placeholder}
      </p>
    </div>
  );
}
