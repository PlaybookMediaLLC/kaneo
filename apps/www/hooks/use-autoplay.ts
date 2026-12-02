import { useEffect, useReducer, useRef } from "react";
import { autoplay, initialAutoplay, isPlaying } from "@/lib/autoplay";

// Steps through `count` items every `interval` ms under the rules in lib/autoplay.ts. This
// hook only wires those rules to the page: the viewport, visibility, hover, focus and the
// reduced-motion setting, which it keeps following if it changes during the visit.
export function useAutoplay<T extends HTMLElement>(
  count: number,
  interval: number,
) {
  const ref = useRef<T>(null);
  const [state, dispatch] = useReducer(autoplay, initialAutoplay);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onMotion = () => dispatch({ type: "reduced", value: motion.matches });
    const onVisibility = () =>
      dispatch({ type: "hidden", value: document.hidden });
    onMotion();
    onVisibility();
    // "In view" means a quarter visible: the hero frame starts low on a laptop screen, and a
    // stacked mobile block can be taller than the viewport, so a stricter rule never fires.
    const observer = new IntersectionObserver(
      ([entry]) =>
        dispatch({ type: "view", value: entry.intersectionRatio >= 0.25 }),
      { threshold: [0, 0.25] },
    );
    observer.observe(el);
    const onEnter = () => dispatch({ type: "hover", value: true });
    const onLeave = () => dispatch({ type: "hover", value: false });
    const onFocusIn = () => dispatch({ type: "focus", value: true });
    const onFocusOut = (event: FocusEvent) => {
      if (!el.contains(event.relatedTarget as Node | null))
        dispatch({ type: "focus", value: false });
    };
    motion.addEventListener("change", onMotion);
    document.addEventListener("visibilitychange", onVisibility);
    el.addEventListener("pointerenter", onEnter);
    el.addEventListener("pointerleave", onLeave);
    el.addEventListener("focusin", onFocusIn);
    el.addEventListener("focusout", onFocusOut);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", onMotion);
      document.removeEventListener("visibilitychange", onVisibility);
      el.removeEventListener("pointerenter", onEnter);
      el.removeEventListener("pointerleave", onLeave);
      el.removeEventListener("focusin", onFocusIn);
      el.removeEventListener("focusout", onFocusOut);
    };
  }, []);

  const playing = isPlaying(state);

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => dispatch({ type: "tick", count }), interval);
    return () => clearTimeout(timer);
  }, [playing, state.index, count, interval]);

  return {
    ref,
    index: state.index,
    playing,
    // The stop button only makes sense while autoplay could still run.
    stopped: state.stopped || state.reduced,
    select: (index: number) => dispatch({ type: "select", index }),
    stop: () => dispatch({ type: "stop" }),
  };
}
