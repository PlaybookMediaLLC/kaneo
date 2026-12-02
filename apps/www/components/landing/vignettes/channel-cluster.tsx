// Shows: website chat, email, the customer portal, GitHub issues and the API all land in one shared inbox.
// Code: apps/api/src/quills/inbound
import { AppWindow, Braces, Inbox, Mail, MessageCircle } from "lucide-react";
import { GithubIcon } from "@/components/icons/github-icon";
import {
  IconTile,
  type TileIcon,
  type TileTone,
} from "@/components/landing/home/icon-tile";
import { cn } from "@/lib/utils";
import { vignette } from "@/lib/vignettes";
import { surface } from "./surface";

// One colour per channel, like the brand marks in a channel picker.
const channels: { icon: TileIcon; tone: TileTone }[] = [
  { icon: MessageCircle, tone: "blue" },
  { icon: Mail, tone: "amber" },
  { icon: AppWindow, tone: "violet" },
  { icon: GithubIcon, tone: "graphite" },
  { icon: Braces, tone: "emerald" },
];

export function ChannelCluster() {
  const copy = vignette.channels;
  return (
    <div className="w-fit">
      <ul className="flex gap-2.5">
        {copy.items.map((label, index) => (
          <li key={label} title={label} className="flex">
            <IconTile
              icon={channels[index].icon}
              tone={channels[index].tone}
              size="lg"
            />
            <span className="sr-only">{label}</span>
          </li>
        ))}
      </ul>
      <div
        aria-hidden="true"
        className="mx-auto h-5 w-[calc(100%-2.75rem)] rounded-b-xl border-x border-b border-indigo-300 dark:border-indigo-500/50"
      />
      <div
        aria-hidden="true"
        className="mx-auto h-3 w-px bg-indigo-300 dark:bg-indigo-500/50"
      />
      <p
        className={cn(
          surface,
          "mx-auto flex w-fit items-center gap-2 py-1 pr-3 pl-1 text-[12px] font-semibold",
        )}
      >
        <IconTile icon={Inbox} tone="blue" size="xs" />
        {copy.inbox}
      </p>
    </div>
  );
}
