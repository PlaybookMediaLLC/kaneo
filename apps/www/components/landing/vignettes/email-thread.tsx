// Shows: an inbound email becomes a conversation, and the reply goes out from your own domain in the same thread.
// Code: apps/api/src/quills/inbound
import { Mail } from "lucide-react";
import { cn } from "@/lib/utils";
import { vignette } from "@/lib/vignettes";
import { Bubble } from "./bubble";
import { Initials } from "./initials";
import { pill, surface } from "./surface";

export function EmailThread() {
  const copy = vignette.email;
  return (
    <div className={cn(surface, "mx-auto flex max-w-sm flex-col gap-2.5 p-4")}>
      <p className="flex items-center gap-2 border-b pb-3">
        <Mail
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
        <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">
          {copy.subject}
        </span>
        <span className={pill}>{copy.channel}</span>
      </p>
      <p className="flex items-center gap-2 text-[12px] font-medium">
        <Initials initials={copy.customer.initials} />
        {copy.customer.name}
      </p>
      <Bubble from="customer">{copy.message}</Bubble>
      <Bubble from="team">{copy.reply}</Bubble>
      <p className="text-right text-[12px] text-muted-foreground">
        {copy.from}
      </p>
    </div>
  );
}
