import { Sparkles } from "lucide-react";
import { MockFrame } from "../mock-frame";
import { conversations, summary, thread } from "./data";

export function InboxMock() {
  return (
    <MockFrame title="Inbox · Open">
      <div className="grid min-h-[360px] md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)]">
        <ul className="border-b md:border-r md:border-b-0">
          {conversations.map((item, index) => (
            <li
              key={item.name}
              className={`flex flex-col gap-1 border-b px-4 py-3 last:border-b-0 ${index === 0 ? "bg-muted" : ""}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-sm font-medium">
                  {item.unread && (
                    <span
                      className="size-1.5 rounded-full bg-primary"
                      aria-hidden="true"
                    />
                  )}
                  {item.name}
                </span>
                <span className="font-mono text-[11px] text-muted-foreground">
                  {item.time}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded border px-1.5 font-mono text-[10px] uppercase text-muted-foreground">
                  {item.channel}
                </span>
                <span className="truncate text-xs text-muted-foreground">
                  {item.preview}
                </span>
              </div>
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-3 p-4">
          {thread.map((message) => (
            <p
              key={message.text}
              className={
                message.from === "note"
                  ? "rounded-lg border border-dashed px-3 py-2 text-xs text-muted-foreground"
                  : "max-w-[85%] rounded-lg bg-muted px-3 py-2 text-sm"
              }
            >
              {message.text}
            </p>
          ))}
          <div className="mt-auto rounded-lg border bg-background p-3">
            <p className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-primary">
              <Sparkles className="size-3.5" aria-hidden="true" />
              AI summary
            </p>
            <p className="mt-2 text-sm leading-relaxed">{summary}</p>
          </div>
        </div>
      </div>
    </MockFrame>
  );
}
