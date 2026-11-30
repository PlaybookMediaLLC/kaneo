import { BookOpen, CheckCircle2, UserRound } from "lucide-react";
import { MockFrame } from "../mock-frame";
import { assistantChat, sources } from "./data";

export function AssistantMock() {
  return (
    <MockFrame title="Messenger widget">
      <div className="flex min-h-[360px] flex-col gap-3 p-4">
        {assistantChat.map((message) => (
          <p
            key={message.text}
            className={
              message.from === "customer"
                ? "ml-auto max-w-[80%] rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground"
                : "max-w-[85%] rounded-lg bg-muted px-3 py-2 text-sm"
            }
          >
            {message.text}
          </p>
        ))}
        <div className="flex flex-wrap gap-1.5">
          {sources.map((source) => (
            <span
              key={source}
              className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] text-muted-foreground"
            >
              <BookOpen className="size-3" aria-hidden="true" />
              {source}
            </span>
          ))}
        </div>
        <p className="inline-flex w-fit items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs">
          <CheckCircle2 className="size-3.5 text-primary" aria-hidden="true" />
          Resolved without a handoff
        </p>
        <div className="mt-auto flex items-start gap-3 rounded-lg border p-3">
          <UserRound
            className="mt-0.5 size-4 shrink-0 text-primary"
            aria-hidden="true"
          />
          <div>
            <p className="text-sm font-medium">
              Billing question handed to the team
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              It had no source for this, so it left a private note for a
              teammate.
            </p>
          </div>
        </div>
      </div>
    </MockFrame>
  );
}
