import { ArrowUpRight } from "lucide-react";

type Point = { title: string; body: string; href?: string };

export function NumberedPoints({ points }: { points: Point[] }) {
  return (
    <ol className="divide-y border-y">
      {points.map((point, index) => (
        <li key={point.title} className="grid grid-cols-[2rem_1fr] gap-3 py-5">
          <span className="font-mono text-xs text-muted-foreground">
            {String(index + 1).padStart(2, "0")}
          </span>
          <div>
            <h3 className="font-medium">
              {point.href ? (
                <a
                  href={point.href}
                  className="inline-flex items-center gap-1 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                >
                  {point.title}
                  <ArrowUpRight
                    className="size-3.5 text-muted-foreground"
                    aria-hidden="true"
                  />
                </a>
              ) : (
                point.title
              )}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              {point.body}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
