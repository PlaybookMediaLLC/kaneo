"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

type FadeInProps = {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  distance?: number;
  threshold?: number;
};

export function FadeIn({
  children,
  className,
  delay = 0,
  distance = 8,
  threshold = 0.15,
}: FadeInProps) {
  const ref = useRef<HTMLDivElement>(null);
  // "ssr" = no JS yet (fully visible for crawlers), "hidden" = JS loaded but
  // not in view, "visible" = animated in
  const [phase, setPhase] = useState<"ssr" | "hidden" | "visible">("ssr");

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Content already on screen at hydration stays put: hiding it would make
    // the first view blink out and back in.
    if (el.getBoundingClientRect().top < window.innerHeight) return;

    // After hydration: hide first (no transition), then set up the observer.
    // The 50ms gap ensures the browser commits the hidden paint before we
    // start observing; otherwise elements already in view skip the animation.
    setPhase("hidden");

    let observer: IntersectionObserver | undefined;
    const timer = setTimeout(() => {
      observer = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) {
            setPhase("visible");
            observer?.disconnect();
          }
        },
        { threshold },
      );
      observer.observe(el);
    }, 50);

    return () => {
      clearTimeout(timer);
      observer?.disconnect();
    };
  }, [threshold]);

  const isHidden = phase === "hidden";

  return (
    <div
      ref={ref}
      className={cn(className)}
      style={
        phase === "ssr"
          ? // SSR / no-JS: fully visible, so crawlers see normal content
            undefined
          : {
              opacity: isHidden ? 0 : 1,
              transform: isHidden
                ? `translateY(${distance}px)`
                : "translateY(0px)",
              transition: isHidden
                ? "none"
                : `opacity 0.5s var(--ease-out-quint, cubic-bezier(0.22, 1, 0.36, 1)) ${delay}ms, transform 0.6s var(--ease-out-quint, cubic-bezier(0.22, 1, 0.36, 1)) ${delay}ms`,
              willChange: isHidden ? "opacity, transform" : "auto",
            }
      }
    >
      {children}
    </div>
  );
}
