import { ArrowRight } from "lucide-react";
import { home } from "@/lib/home";

// Chatwoot's announcement bar slot, pointing at our own product page.
export function AnnouncementBar() {
  const copy = home.announcement;
  return (
    <aside aria-label="Announcement">
      <a
        href={copy.href}
        className="group flex min-h-10 items-center justify-center gap-2 bg-graphite-900 px-4 py-2 text-center text-xs text-paper-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo-300 dark:bg-graphite-950"
      >
        <span className="rounded-full bg-indigo-600 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider">
          {copy.tag}
        </span>
        <span>{copy.text}</span>
        <ArrowRight
          className="size-3.5 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
          aria-hidden="true"
        />
      </a>
    </aside>
  );
}
