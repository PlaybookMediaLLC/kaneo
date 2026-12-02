import { ChevronUp } from "lucide-react";
import { MockFrame } from "../mock-frame";
import { roadmap } from "./data";

export function RoadmapMock() {
  return (
    <MockFrame title="Public roadmap">
      <div className="grid gap-3 p-4 sm:grid-cols-3">
        {roadmap.map((column) => (
          <div key={column.column} className="rounded-lg bg-muted p-2">
            <p className="px-1 pb-2 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
              {column.column}
            </p>
            <ul className="space-y-2">
              {column.posts.map((post) => (
                <li
                  key={post.title}
                  className="flex items-start gap-2 rounded-md border bg-card p-2.5"
                >
                  <span className="flex w-9 shrink-0 flex-col items-center rounded border py-0.5 font-mono text-[11px]">
                    <ChevronUp className="size-3" aria-hidden="true" />
                    {post.votes}
                    <span className="sr-only"> votes</span>
                  </span>
                  <span className="text-sm leading-snug">{post.title}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </MockFrame>
  );
}
