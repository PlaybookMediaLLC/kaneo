import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function PageIntro({
  eyebrow,
  title,
  subtitle,
  description,
  children,
  className,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  /** A muted second line at the same size, as in the homepage headlines. */
  subtitle?: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("max-w-4xl", className)}>
      {eyebrow ? (
        <div className="mb-5 text-[15px] text-muted-foreground">{eyebrow}</div>
      ) : null}
      <h1 className="text-balance text-display-md md:text-display-lg">
        <span className="block">{title}</span>
        {subtitle && (
          <span className="block text-muted-foreground">{subtitle}</span>
        )}
      </h1>
      {description ? (
        <p className="mt-5 max-w-2xl text-pretty text-[19px] leading-[1.45] text-muted-foreground md:text-display-sm">
          {description}
        </p>
      ) : null}
      {children}
    </header>
  );
}
