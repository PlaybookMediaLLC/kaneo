import { productPages } from "@/lib/features";
import { cn } from "@/lib/utils";

// The hero's backdrop, after unkey.com: rows of chips naming real capabilities (every product
// page's own list), drifting slowly sideways. Decorative, so screen readers skip it, and it
// holds still for reduced motion.
const words = productPages.flatMap((page) => page.capabilities);

const tones = [
  "border-emerald-500/40 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200",
  "border-sky-500/40 bg-sky-500/15 text-sky-800 dark:text-sky-200",
  "border-violet-500/40 bg-violet-500/15 text-violet-800 dark:text-violet-200",
  "border-rose-500/40 bg-rose-500/15 text-rose-800 dark:text-rose-200",
  "border-amber-400/40 bg-amber-400/15 text-amber-800 dark:text-amber-100",
  "border-lime-500/50 bg-signal/20 text-lime-800 dark:text-signal",
];

// Spread the words across rows and light about a third of the chips; fixed formulas, so the
// server and the browser draw the same field.
const rows = Array.from({ length: 15 }, (_, row) => ({
  id: `row-${row}`,
  duration: `${80 + row * 9}s`,
  reverse: row % 2 === 1,
  chips: Array.from({ length: 14 }, (_, i) => ({
    id: `chip-${i}`,
    word: words[(row * 7 + i * 3) % words.length],
    tone: (row * 5 + i * 7) % 3 === 0 ? tones[(row + i) % tones.length] : "",
  })),
}));

export function ChipField({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none overflow-hidden select-none",
        className,
      )}
    >
      <div className="flex h-full flex-col justify-evenly opacity-80">
        {rows.map((line) => (
          <div
            key={line.id}
            className="flex w-max animate-drift gap-2.5 motion-reduce:animate-none"
            style={{
              animationDuration: line.duration,
              animationDirection: line.reverse ? "reverse" : "normal",
            }}
          >
            {/* Two copies of the row, so the drift loops without a seam. */}
            {[0, 1].flatMap((copy) =>
              line.chips.map((chip) => (
                <span
                  key={`${copy}:${chip.id}`}
                  className={cn(
                    "border px-2 py-0.5 font-mono text-[12px] whitespace-nowrap",
                    chip.tone || "border-foreground/10 text-foreground/25",
                  )}
                >
                  {chip.word}
                </span>
              )),
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
