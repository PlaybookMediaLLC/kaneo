import { Globe, Search } from "lucide-react";
import { MockFrame } from "../mock-frame";
import { collections } from "./data";

export function HelpCenterMock() {
  return (
    <MockFrame title="help.yourcompany.com">
      <div className="min-h-[360px] p-6">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium">Help center</p>
          <span className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] text-muted-foreground">
            <Globe className="size-3" aria-hidden="true" />
            English · Deutsch · 日本語
          </span>
        </div>
        <p className="mt-8 text-2xl font-medium tracking-tight">
          How can we help?
        </p>
        <div className="mt-4 flex h-10 items-center gap-2 rounded-lg border bg-background px-3 text-sm text-muted-foreground">
          <Search className="size-4" aria-hidden="true" />
          Search articles or ask a question
        </div>
        <ul className="mt-6 grid grid-cols-2 gap-3">
          {collections.map((item) => (
            <li key={item.title} className="rounded-lg border p-3">
              <p className="text-sm font-medium">{item.title}</p>
              <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                {item.count} articles
              </p>
            </li>
          ))}
        </ul>
      </div>
    </MockFrame>
  );
}
