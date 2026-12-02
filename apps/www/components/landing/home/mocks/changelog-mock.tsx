import { Sparkles } from "lucide-react";
import { MockFrame } from "../mock-frame";
import { changelog } from "./data";

export function ChangelogMock() {
  return (
    <MockFrame title="Changelog">
      <ol className="divide-y">
        {changelog.map((entry) => (
          <li
            key={entry.title}
            className="grid gap-1 p-5 sm:grid-cols-[7rem_1fr]"
          >
            <span className="font-mono text-[11px] text-muted-foreground">
              {entry.date}
            </span>
            <div>
              <p className="flex items-center gap-2 text-sm font-medium">
                {entry.title}
                <span className="rounded border px-1.5 font-mono text-[10px] uppercase text-muted-foreground">
                  {entry.category}
                </span>
              </p>
              <p className="mt-1 text-sm text-muted-foreground">{entry.body}</p>
              {entry.notified && (
                <p className="mt-2 flex items-center gap-1.5 text-xs text-primary">
                  <Sparkles className="size-3" aria-hidden="true" />
                  {entry.notified}
                </p>
              )}
            </div>
          </li>
        ))}
      </ol>
    </MockFrame>
  );
}
