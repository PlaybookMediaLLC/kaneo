import { defaultParseSearch } from "@tanstack/react-router";
import { getSafeRedirectPath } from "../ui/upstream";
import { teamHref } from "./team-href";

export type ProductExperience = "projects" | "feedback";

export interface ProductMemory {
  active: ProductExperience;
  projectsPath?: string;
  feedbackPath?: string;
}

const STORAGE_PREFIX = "quills.product-memory";
const MAX_PATH_LENGTH = 512;

const storageKey = (userId: string, workspaceId: string) =>
  JSON.stringify([STORAGE_PREFIX, userId, workspaceId]);

/** The canonical Kaneo workspace home address. */
export const projectsHomeHref = (workspaceId: string) =>
  `/dashboard/workspace/${encodeURIComponent(workspaceId)}`;

/** Split an internal path string into TanStack Router `to`, typed `search`, and `hash`. */
export function splitHref(href: string): {
  to: string;
  search?: Record<string, unknown>;
  hash?: string;
} {
  const hashIndex = href.indexOf("#");
  const beforeHash = hashIndex === -1 ? href : href.slice(0, hashIndex);
  const hash = hashIndex === -1 ? undefined : href.slice(hashIndex + 1);
  const queryIndex = beforeHash.indexOf("?");
  const to =
    queryIndex === -1
      ? beforeHash || "/"
      : beforeHash.slice(0, queryIndex) || "/";
  const query = queryIndex === -1 ? "" : beforeHash.slice(queryIndex);
  const search = query ? defaultParseSearch(query) : undefined;
  return {
    to,
    ...(search && Object.keys(search).length > 0 ? { search } : {}),
    ...(hash ? { hash } : {}),
  };
}

function safeDecodeSegment(segment: string): string | null {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

function safeSegments(path: unknown): string[] | null {
  if (typeof path !== "string" || path.length > MAX_PATH_LENGTH) return null;
  if (/%2e/i.test(path)) return null;
  const canonical = getSafeRedirectPath(path);
  if (!canonical) return null;
  const pathname = new URL(canonical, "https://redirect.invalid").pathname;
  const decoded: string[] = [];
  for (const raw of pathname.split("/").slice(1)) {
    const seg = safeDecodeSegment(raw);
    if (seg === null || seg === "." || seg === "..") return null;
    decoded.push(seg);
  }
  return decoded;
}

/** True when `path` is a safe in-app Kaneo route scoped to `workspaceId`. */
export function isSafeProjectsPath(
  workspaceId: string,
  path: unknown,
): path is string {
  if (!workspaceId) return false;
  const segments = safeSegments(path);
  if (!segments || segments.length < 3) return false;
  if (segments[0] !== "dashboard" || segments[1] !== "workspace") return false;
  if (segments[2] !== workspaceId) return false;
  return (segments[3] ?? "").toLowerCase() !== "quills";
}

/** True when `path` is a safe in-app Quills teammate route scoped to `workspaceId`. */
export function isSafeFeedbackPath(
  workspaceId: string,
  path: unknown,
): path is string {
  if (!workspaceId) return false;
  const segments = safeSegments(path);
  if (!segments || segments.length < 2) return false;
  return segments[0] === "feedback" && segments[1] === workspaceId;
}

function parseProductMemory(
  workspaceId: string,
  parsed: unknown,
): ProductMemory | null {
  if (typeof parsed !== "object" || parsed === null) return null;
  const candidate = parsed as Record<string, unknown>;
  const active =
    candidate.active === "projects" || candidate.active === "feedback"
      ? candidate.active
      : null;
  if (!active) return null;
  const projectsPath = isSafeProjectsPath(workspaceId, candidate.projectsPath)
    ? candidate.projectsPath
    : undefined;
  const feedbackPath = isSafeFeedbackPath(workspaceId, candidate.feedbackPath)
    ? candidate.feedbackPath
    : undefined;
  return { active, projectsPath, feedbackPath };
}

function readRaw(userId: string, workspaceId: string): ProductMemory | null {
  if (!userId || !workspaceId || typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(storageKey(userId, workspaceId));
    return raw ? parseProductMemory(workspaceId, JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

function writeRaw(userId: string, workspaceId: string, memory: ProductMemory) {
  if (!userId || !workspaceId || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      storageKey(userId, workspaceId),
      JSON.stringify(memory),
    );
  } catch {
    return;
  }
}

/** Read saved product memory for a `(userId, workspaceId)` pair. */
export const readProductMemory = (userId?: string, workspaceId?: string) =>
  userId && workspaceId ? readRaw(userId, workspaceId) : null;

/** Record the currently open path for either Projects or Feedback. */
export function recordProductPath(
  userId: string | undefined,
  workspaceId: string | undefined,
  experience: ProductExperience,
  fullPath: string,
): void {
  if (!userId || !workspaceId) return;
  const safe =
    experience === "projects"
      ? isSafeProjectsPath(workspaceId, fullPath)
      : isSafeFeedbackPath(workspaceId, fullPath);
  if (!safe) return;
  const previous = readRaw(userId, workspaceId);
  writeRaw(userId, workspaceId, {
    ...previous,
    active: experience,
    ...(experience === "projects"
      ? { projectsPath: fullPath }
      : { feedbackPath: fullPath }),
  });
}

/** Mark the active experience immediately on click before navigation settles. */
export function setActiveProduct(
  userId: string | undefined,
  workspaceId: string | undefined,
  experience: ProductExperience,
): void {
  if (!userId || !workspaceId) return;
  writeRaw(userId, workspaceId, {
    ...readRaw(userId, workspaceId),
    active: experience,
  });
}

/**
 * Compute the link destination for a product switcher tab.
 * Switching to the other product restores its last visited path; clicking the
 * already-active product returns cleanly to that product's home screen.
 */
export function resolveSwitchHref(
  userId: string | undefined,
  workspaceId: string,
  target: ProductExperience,
  current: ProductExperience,
): string {
  const home =
    target === "projects"
      ? projectsHomeHref(workspaceId)
      : teamHref(workspaceId);
  if (target === current) return home;
  const memory = readProductMemory(userId, workspaceId);
  return (
    (target === "projects" ? memory?.projectsPath : memory?.feedbackPath) ??
    home
  );
}

/**
 * Resolve the post-login landing path for `/dashboard`.
 * Returns the remembered Feedback route only when the caller holds `readQuills`
 * and last worked in Feedback; otherwise falls back safely to Kaneo Projects Home.
 */
export function resolveDashboardLandingHref(
  userId: string | undefined,
  workspaceId: string,
  canReadQuills: boolean,
): string {
  const memory = readProductMemory(userId, workspaceId);
  if (memory?.active === "feedback") {
    if (canReadQuills) return memory.feedbackPath ?? teamHref(workspaceId);
    setActiveProduct(userId, workspaceId, "projects");
  }
  return projectsHomeHref(workspaceId);
}
