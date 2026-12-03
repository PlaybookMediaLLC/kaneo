// Shows: a customer asks for something in a support conversation, and the reply adds their vote.
// Code: apps/web/src/quills/pages/team-conversation
import { cn } from "@/lib/utils";
import { vignette } from "@/lib/vignettes";
import { Bubble } from "./bubble";
import { Initials } from "./initials";
import { surface } from "./surface";

export function LoopConversation() {
  const copy = vignette.loop.conversation;
  return (
    <div className={cn(surface, "mx-auto flex max-w-sm flex-col gap-2.5 p-4")}>
      <p className="flex items-center gap-2 text-[12px] font-medium">
        <Initials initials={vignette.maya.initials} />
        {vignette.maya.name}
      </p>
      <Bubble from="customer">{copy.message}</Bubble>
      <Bubble from="team">{copy.reply}</Bubble>
    </div>
  );
}
