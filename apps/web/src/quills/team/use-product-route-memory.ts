import { useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import {
  type ProductExperience,
  recordProductPath,
  resolveSwitchHref,
  setActiveProduct,
  splitHref,
} from "./product-memory";

export interface UseProductRouteMemoryOptions {
  userId?: string;
  workspaceId?: string;
  experience: ProductExperience;
  canSwitch: boolean;
  /** When false, skip persisting the current path (for example while access is loading or denied). */
  record?: boolean;
}

const BLOCKING_POPUP_SELECTOR = [
  '[role="dialog"]',
  '[role="alertdialog"]',
  '[role="menu"]',
  '[role="listbox"]',
]
  .map((role) => `${role}:not([data-closed]):not([hidden])`)
  .join(", ");

function isEditableOrBlocked(target: EventTarget | null): boolean {
  if (target instanceof HTMLElement) {
    if (target.isContentEditable) return true;
    const tag = target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
    if (target.closest(".ProseMirror")) return true;
  }
  return Boolean(document.querySelector(BLOCKING_POPUP_SELECTOR));
}

const SHORTCUT_TARGETS: Record<string, ProductExperience> = {
  Digit1: "projects",
  "1": "projects",
  Digit2: "feedback",
  "2": "feedback",
};

function resolveShortcutTarget(event: KeyboardEvent): ProductExperience | null {
  if (event.defaultPrevented || event.isComposing || event.repeat) return null;
  if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
    return null;
  }
  if (isEditableOrBlocked(event.target)) return null;
  return SHORTCUT_TARGETS[event.code] ?? SHORTCUT_TARGETS[event.key] ?? null;
}

/**
 * Records the current in-app path for `(userId, workspaceId)` and binds Alt+1 / Alt+2
 * to switch smoothly between Projects and Feedback without editing upstream shortcuts.
 */
export function useProductRouteMemory({
  userId,
  workspaceId,
  experience,
  canSwitch,
  record = true,
}: UseProductRouteMemoryOptions): void {
  const navigate = useNavigate();
  const fullPath = useLocation({ select: (location) => location.href });

  useEffect(() => {
    if (!record || !userId || !workspaceId) return;
    recordProductPath(userId, workspaceId, experience, fullPath);
  }, [record, userId, workspaceId, experience, fullPath]);

  useEffect(() => {
    if (!canSwitch || !workspaceId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = resolveShortcutTarget(event);
      if (!target || target === experience) return;
      event.preventDefault();
      const href = resolveSwitchHref(userId, workspaceId, target, experience);
      setActiveProduct(userId, workspaceId, target);
      void navigate(splitHref(href));
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [canSwitch, workspaceId, userId, experience, navigate]);
}
