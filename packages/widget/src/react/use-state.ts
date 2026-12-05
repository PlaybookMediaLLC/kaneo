import { useSyncExternalStore } from "react";
import Quills, { type WidgetState } from "../index.js";

const SERVER_SNAPSHOT: WidgetState = Object.freeze({
  initialized: false,
  open: false,
  placement: "right",
  theme: "auto",
  locale: null,
  unreadCount: 0,
  user: null,
  identified: false,
});

let cachedSnapshot: WidgetState = SERVER_SNAPSHOT;

function sameState(a: WidgetState, b: WidgetState): boolean {
  return (
    a.initialized === b.initialized &&
    a.open === b.open &&
    a.placement === b.placement &&
    a.theme === b.theme &&
    a.locale === b.locale &&
    a.unreadCount === b.unreadCount &&
    a.identified === b.identified &&
    a.user?.id === b.user?.id &&
    a.user?.email === b.user?.email &&
    a.user?.name === b.user?.name &&
    a.user?.avatarUrl === b.user?.avatarUrl
  );
}

function getSnapshot(): WidgetState {
  const next = Quills.getState();
  if (!sameState(cachedSnapshot, next)) cachedSnapshot = next;
  return cachedSnapshot;
}

function subscribe(onStoreChange: () => void): () => void {
  return Quills.on("statechange", () => {
    cachedSnapshot = Quills.getState();
    onStoreChange();
  });
}

/**
 * Reactively subscribes to the Quills widget state (`open`, `unreadCount`, `identified`, `user`,
 * `theme`, `locale`). Safe under SSR and React 18 / 19 concurrent rendering.
 */
export function useQuillsState(): WidgetState {
  return useSyncExternalStore(subscribe, getSnapshot, () => SERVER_SNAPSHOT);
}
