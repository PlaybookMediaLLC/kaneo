import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTeamRuntime } from "../../team/runtime";

const scrollPositions = new Map<string, number>();
export function useDashboardView(ready: boolean) {
  const { workspaceId, viewer } = useTeamRuntime();
  const [panel, setPanel] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now);
  const scroll = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const scope = JSON.stringify([workspaceId, viewer.id]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);
  useLayoutEffect(() => {
    const element = scroll.current;
    if (!element || !ready) return;
    element.scrollTop = scrollPositions.get(scope) ?? 0;
    return () => {
      scrollPositions.set(scope, element.scrollTop);
    };
  }, [scope, ready]);
  function open(id: string) {
    trigger.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    setPanel(id);
  }
  function close() {
    setPanel(null);
    requestAnimationFrame(() =>
      trigger.current?.focus({ preventScroll: true }),
    );
  }
  return { scroll, panel, now, open, close };
}
