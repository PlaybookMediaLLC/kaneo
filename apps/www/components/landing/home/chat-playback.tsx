"use client";

import { useEffect, useRef, useState } from "react";
import { Bubble } from "@/components/landing/vignettes/bubble";
import { surface } from "@/components/landing/vignettes/surface";
import type { ScriptLine } from "@/lib/home";
import { playbackTimeline } from "@/lib/playback";
import { cn } from "@/lib/utils";

// Plays a scripted conversation once, line by line, when it scrolls into view. Before
// hydration and with reduced motion the whole transcript shows at once.
export function ChatPlayback({
  script,
  assistantName,
}: {
  script: ScriptLine[];
  assistantName: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(script.length);
  const [typing, setTyping] = useState<ScriptLine["from"] | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches) return;
    setShown(0);
    const timers: number[] = [];
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        playbackTimeline(script).forEach((step, index) => {
          const { typingFrom } = step;
          if (typingFrom !== null)
            timers.push(
              window.setTimeout(
                () => setTyping(script[index].from),
                typingFrom,
              ),
            );
          timers.push(
            window.setTimeout(() => {
              setTyping(null);
              setShown(index + 1);
            }, step.showAt),
          );
        });
      },
      { threshold: 0.4 },
    );
    observer.observe(el);
    // Reduced motion turned on mid-play: stop and show the whole transcript.
    const onMotion = () => {
      if (!motion.matches) return;
      observer.disconnect();
      for (const timer of timers) clearTimeout(timer);
      setTyping(null);
      setShown(script.length);
    };
    motion.addEventListener("change", onMotion);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", onMotion);
      for (const timer of timers) clearTimeout(timer);
    };
  }, [script]);

  return (
    <div
      ref={ref}
      className={cn(
        surface,
        "mx-auto flex min-h-[21rem] max-w-sm flex-col justify-end gap-2.5 p-4",
      )}
    >
      {script.slice(0, shown).map((line) =>
        line.from === "system" ? (
          <p
            key={line.text}
            className="self-center rounded-full bg-stone-100 px-3 py-1 text-center text-[12px] font-medium text-muted-foreground animate-in fade-in duration-300 motion-reduce:animate-none dark:bg-ink-850"
          >
            {line.text}
          </p>
        ) : (
          <Bubble
            key={line.text}
            from={line.from}
            label={line.from === "assistant" ? assistantName : undefined}
            className="animate-in fade-in slide-in-from-bottom-1 duration-300 motion-reduce:animate-none"
          >
            {line.text}
          </Bubble>
        ),
      )}
      {typing && (
        <span
          aria-hidden="true"
          className={cn(
            "flex gap-1 rounded-2xl px-3.5 py-3",
            typing === "team"
              ? "self-end bg-graphite-900 dark:bg-paper-50"
              : "self-start bg-violet-50 ring-1 ring-violet-200 dark:bg-violet-500/10 dark:ring-violet-500/30",
          )}
        >
          {[0, 150, 300].map((delay) => (
            <span
              key={delay}
              className={cn(
                "size-1.5 animate-bounce rounded-full",
                typing === "team"
                  ? "bg-paper-50/70 dark:bg-ink-900"
                  : "bg-violet-500/60",
              )}
              style={{ animationDelay: `${delay}ms` }}
            />
          ))}
        </span>
      )}
    </div>
  );
}
