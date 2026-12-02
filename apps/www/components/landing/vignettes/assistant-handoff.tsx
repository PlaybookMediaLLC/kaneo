// Shows: when the assistant can't help, it hands the conversation to the team with an internal note.
// Code: apps/api/src/quills/support/customer/handoff.ts
import { cn } from "@/lib/utils";
import { vignette } from "@/lib/vignettes";
import { Bubble } from "./bubble";
import { surface } from "./surface";

export function AssistantHandoff() {
  const copy = vignette.handoff;
  return (
    <div className={cn(surface, "mx-auto flex max-w-sm flex-col gap-2.5 p-4")}>
      <Bubble from="customer">{copy.question}</Bubble>
      <Bubble from="assistant" label={vignette.sources.node}>
        {copy.reply}
      </Bubble>
      <span aria-hidden="true" className="my-1 h-px bg-border" />
      <Bubble from="note" label={copy.note}>
        {copy.noteBody}
      </Bubble>
    </div>
  );
}
