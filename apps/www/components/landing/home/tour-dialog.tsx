"use client";

import { Play } from "lucide-react";
import {
  Dialog,
  DialogDescription,
  DialogPopup,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { home } from "@/lib/home";

// The one-minute tour (scripts/generate-tour.mjs): real screens with sample data, captions on
// by default, and the same lines as text below for anyone who can't watch.
export function TourDialog() {
  const copy = home.tour;
  return (
    <Dialog>
      <DialogTrigger className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-1 text-[15px] font-medium text-foreground transition-colors hover:text-indigo-600 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring dark:hover:text-indigo-400">
        <span className="inline-grid size-7 place-items-center rounded-full bg-foreground text-background">
          <Play
            className="size-3 translate-x-px fill-current"
            aria-hidden="true"
          />
        </span>
        {copy.cta}
      </DialogTrigger>
      <DialogPopup className="max-w-4xl p-0">
        <div className="p-5 pb-3">
          <DialogTitle className="text-lg font-medium">
            {copy.title}
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            {copy.description}
          </DialogDescription>
        </div>
        <video
          className="aspect-[16/10] w-full bg-graphite-900"
          controls
          playsInline
          preload="none"
          poster="/videos/tour-poster.jpg"
        >
          <source src="/videos/tour.mp4" type="video/mp4" />
          <track
            kind="captions"
            src="/videos/tour.vtt"
            srcLang="en"
            label="English"
            default
          />
        </video>
        <ol className="list-decimal space-y-1 px-5 py-4 pl-10 text-[13px] leading-relaxed text-muted-foreground">
          {copy.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </DialogPopup>
    </Dialog>
  );
}
