import { ArrowRight } from "lucide-react";
import { latestRelease } from "@/lib/announcement";

// Mirrors Chatwoot's announcement bar, fed by our newest release instead of hand-written copy.
export function AnnouncementBar() {
  const release = latestRelease();
  if (!release) return null;
  return (
    <a
      href={release.href}
      className="group flex min-h-10 items-center justify-center gap-2 bg-graphite-900 px-4 py-2 text-center text-xs text-paper-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo-300 dark:bg-graphite-950"
    >
      <span className="rounded-full bg-indigo-600 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider">
        v{release.version}
      </span>
      <span>See what's new in the latest release</span>
      <ArrowRight
        className="size-3.5 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
        aria-hidden="true"
      />
    </a>
  );
}
