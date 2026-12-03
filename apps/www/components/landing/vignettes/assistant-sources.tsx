// Shows: the assistant learns from help articles, feedback posts, changelog entries, the status page and uploaded documents.
// Code: apps/api/src/quills/assistant/documents.ts
import {
  Activity,
  BookOpen,
  FileText,
  Lightbulb,
  Megaphone,
  Sparkles,
} from "lucide-react";
import {
  IconTile,
  type TileIcon,
  type TileTone,
} from "@/components/landing/home/icon-tile";
import { cn } from "@/lib/utils";
import { vignette } from "@/lib/vignettes";
import { surface } from "./surface";

const marks: { icon: TileIcon; tone: TileTone }[] = [
  { icon: BookOpen, tone: "amber" },
  { icon: Lightbulb, tone: "violet" },
  { icon: Megaphone, tone: "blue" },
  { icon: Activity, tone: "emerald" },
  { icon: FileText, tone: "graphite" },
];

export function AssistantSources() {
  const copy = vignette.sources;
  return (
    <div className="mx-auto grid max-w-lg grid-cols-[minmax(0,1fr)_2rem_7.5rem] items-center sm:grid-cols-[minmax(0,1fr)_2.5rem_10rem]">
      <ul className="space-y-2">
        {copy.items.map((item, index) => {
          return (
            <li
              key={item.kind}
              className={cn(
                surface,
                "flex items-center gap-2.5 py-2 pr-3 pl-2",
              )}
            >
              <IconTile
                icon={marks[index].icon}
                tone={marks[index].tone}
                size="sm"
              />
              <span className="min-w-0">
                <span className="block text-[12px] text-muted-foreground">
                  {item.kind}
                </span>
                <span className="block truncate text-[13px] font-medium">
                  {item.label}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
      {/* A bracket gathers the sources into the assistant. */}
      <div
        aria-hidden="true"
        className="flex items-center self-stretch py-[26px]"
      >
        <div className="h-full w-1/2 rounded-r-lg border-y border-r border-violet-400" />
        <div className="h-px w-1/2 bg-violet-400" />
      </div>
      <div className={cn(surface, "p-3 text-center sm:p-4")}>
        <IconTile icon={Sparkles} tone="violet" size="lg" className="mx-auto" />
        <p className="mt-3 text-sm font-semibold">{copy.node}</p>
        <p className="mt-1 text-[12px] leading-snug text-muted-foreground">
          {copy.nodeNote}
        </p>
      </div>
    </div>
  );
}
