import { useEffect, useRef } from "react";
import Quills from "../index.js";
import type { EventName, EventHandler } from "../types.js";

/**
 * Subscribe to a widget event for the component's lifetime. The handler
 * is stored in a ref so inline callbacks do not detach and re-subscribe on every render.
 */
export function useQuillsEvent<T extends EventName>(
  name: T,
  handler: EventHandler<T>,
): void {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    const unsub = Quills.on(name, (payload) => handlerRef.current(payload));
    return unsub;
  }, [name]);
}
