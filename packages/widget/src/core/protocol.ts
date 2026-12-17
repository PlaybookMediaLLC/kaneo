// Zero-dependency iframe boundary validators for the host facade (#316).

import {
  isRec,
  isStr,
  WIDGET_TAB_KEYS,
  WIDGET_VIEWS,
  type WidgetMode,
  type WidgetTabKey,
  type WidgetViewName,
} from "./options.js";

export { WIDGET_VIEWS, WIDGET_TAB_KEYS };
export type { WidgetViewName, WidgetTabKey, WidgetMode };

export interface WidgetUser {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string | null;
}

export interface IdentifyWarning {
  code: string;
  field: string;
}

export interface EventMap {
  ready: Record<string, never>;
  open: {
    view?: WidgetViewName;
    postId?: string;
    articleId?: string;
    entryId?: string;
    conversationId?: string;
  };
  close: Record<string, never>;
  "post:created": {
    id: string;
    title: string;
    board: { id: string; name: string; slug: string };
    statusId: string | null;
  };
  vote: {
    postId: string;
    voted: boolean;
    voteCount?: number;
  };
  "comment:created": {
    postId: string;
    commentId: string;
    parentId: string | null;
  };
  identify: {
    success: boolean;
    user: WidgetUser | null;
    anonymous: boolean;
    error?: string;
    warnings?: IdentifyWarning[];
  };
  "email-submitted": { email: string };
  "conversation:started": { conversationId: string; messageId: string };
  "message:sent": { conversationId: string; messageId: string };
  "agent:handoff": { conversationId: string; messageId: string };
  unread: { count: number };
  presence: { online: boolean; withinOfficeHours: boolean };
  statechange: {
    initialized: boolean;
    open: boolean;
    placement: "left" | "right";
    theme: "auto" | "light" | "dark";
    locale: string | null;
    unreadCount: number;
    user: WidgetUser | null;
    identified: boolean;
  };
  announcement: { entryId: string; title: string };
  error: { code: string; message: string };
}

type EventMessage = {
  [
    K in
      | "ready"
      | "open"
      | "close"
      | "post:created"
      | "vote"
      | "comment:created"
      | "identify"
      | "email-submitted"
      | "conversation:started"
      | "message:sent"
      | "agent:handoff"
      | "unread"
      | "presence"
  ]: {
    type: "quackback:event";
    name: K;
    payload: EventMap[K];
  };
}[
  | "ready"
  | "open"
  | "close"
  | "post:created"
  | "vote"
  | "comment:created"
  | "identify"
  | "email-submitted"
  | "conversation:started"
  | "message:sent"
  | "agent:handoff"
  | "unread"
  | "presence"];

export type OutboundMessage =
  | { type: "quackback:write-result"; id: string; success: false }
  | {
      type: "quackback:write-result";
      id: string;
      success: true;
      conversationId: string;
      messageId: string;
      preview: string;
      avatarUrl: string | null;
    }
  | { type: "quackback:ready" }
  | { type: "quackback:close" }
  | { type: "quackback:navigate"; url: string }
  | { type: "quackback:expand"; expanded: boolean }
  | {
      type: "quackback:identify-result";
      success: boolean;
      user?: WidgetUser | null;
      error?: string;
      warnings?: IdentifyWarning[];
    }
  | { type: "quackback:auth-change"; user: WidgetUser | null }
  | { type: "quackback:logout-complete" }
  | { type: "quackback:unread"; count: number }
  | {
      type: "quackback:announce";
      entryId: string;
      title: string;
      open: boolean;
    }
  | { type: "quackback:capture"; id: string }
  | EventMessage;

const VIEWS = new Set<string>(WIDGET_VIEWS);
const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;
const NO = { success: false as const };
const ok = (data: OutboundMessage) => ({ success: true as const, data });

const isBool = (v: unknown): v is boolean => typeof v === "boolean";
const isCount = (v: unknown): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= 0;
const hasStrs = (o: Record<string, unknown>, ...keys: string[]) =>
  keys.every((k) => isStr(o[k]));

function parseUser(v: unknown): WidgetUser | null {
  if (
    !isRec(v) ||
    !hasStrs(v, "id", "name", "email") ||
    !v.id ||
    (v.avatarUrl !== undefined && v.avatarUrl !== null && !isStr(v.avatarUrl))
  )
    return null;
  return {
    id: v.id as string,
    name: v.name as string,
    email: v.email as string,
    ...(v.avatarUrl !== undefined
      ? { avatarUrl: v.avatarUrl as string | null }
      : {}),
  };
}

function parseWarnings(v: unknown): IdentifyWarning[] | null {
  if (!Array.isArray(v)) return null;
  const list: IdentifyWarning[] = [];
  for (const item of v) {
    if (!isRec(item) || !hasStrs(item, "code", "field")) return null;
    list.push({ code: item.code as string, field: item.field as string });
  }
  return list;
}

function parseIdentifyFields(
  raw: Record<string, unknown>,
  requireUser: boolean,
) {
  if (!isBool(raw.success)) return null;
  const user =
    raw.user === null
      ? { user: null }
      : raw.user === undefined
        ? requireUser
          ? null
          : {}
        : ((u) => (u ? { user: u } : null))(parseUser(raw.user));
  if (!user || (raw.error !== undefined && !isStr(raw.error))) return null;
  const warnings =
    raw.warnings === undefined ? undefined : parseWarnings(raw.warnings);
  if (warnings === null) return null;
  return {
    success: raw.success,
    ...user,
    ...(raw.error !== undefined && { error: raw.error }),
    ...(warnings !== undefined && { warnings }),
  };
}

const pickStrs = (o: Record<string, unknown>, keys: readonly string[]) => {
  const out: Record<string, string> = {};
  for (const k of keys) {
    if (!isStr(o[k])) return null;
    out[k] = o[k];
  }
  return out;
};

function parseEventPayload(name: string, p: unknown): unknown {
  if (!isRec(p)) return null;
  switch (name) {
    case "ready":
    case "close":
      return {};
    case "open": {
      if (p.view !== undefined && (!isStr(p.view) || !VIEWS.has(p.view)))
        return null;
      const out: EventMap["open"] = {};
      if (p.view !== undefined) out.view = p.view as WidgetViewName;
      for (const k of [
        "postId",
        "articleId",
        "entryId",
        "conversationId",
      ] as const) {
        if (p[k] !== undefined) {
          if (!isStr(p[k])) return null;
          out[k] = p[k];
        }
      }
      return out;
    }
    case "post:created": {
      const top = pickStrs(p, ["id", "title"]);
      const board = isRec(p.board)
        ? pickStrs(p.board, ["id", "name", "slug"])
        : null;
      if (!top || !board || (p.statusId !== null && !isStr(p.statusId)))
        return null;
      return { ...top, board, statusId: p.statusId };
    }
    case "vote":
      return isStr(p.postId) &&
        isBool(p.voted) &&
        (p.voteCount === undefined || isCount(p.voteCount))
        ? {
            postId: p.postId,
            voted: p.voted,
            ...(p.voteCount !== undefined && { voteCount: p.voteCount }),
          }
        : null;
    case "comment:created": {
      const ids = pickStrs(p, ["postId", "commentId"]);
      return ids && (p.parentId === null || isStr(p.parentId))
        ? { ...ids, parentId: p.parentId }
        : null;
    }
    case "identify": {
      if (!isBool(p.anonymous)) return null;
      const base = parseIdentifyFields(p, true);
      return base
        ? { ...base, user: base.user ?? null, anonymous: p.anonymous }
        : null;
    }
    case "email-submitted":
      return pickStrs(p, ["email"]);
    case "conversation:started":
    case "message:sent":
    case "agent:handoff":
      return pickStrs(p, ["conversationId", "messageId"]);
    case "unread":
      return isCount(p.count) ? { count: p.count } : null;
    case "presence":
      return isBool(p.online) && isBool(p.withinOfficeHours)
        ? { online: p.online, withinOfficeHours: p.withinOfficeHours }
        : null;
    default:
      return null;
  }
}

export const outboundMessageSchema = {
  safeParse(
    raw: unknown,
  ): { success: true; data: OutboundMessage } | { success: false } {
    if (!isRec(raw) || !isStr(raw.type) || !raw.type.startsWith("quackback:"))
      return NO;
    const type = raw.type;
    switch (type.slice(10)) {
      case "ready":
      case "close":
      case "logout-complete":
        return ok({ type } as OutboundMessage);
      case "navigate":
        return isStr(raw.url)
          ? ok({ type, url: raw.url } as OutboundMessage)
          : NO;
      case "expand":
        return isBool(raw.expanded)
          ? ok({ type, expanded: raw.expanded } as OutboundMessage)
          : NO;
      case "write-result": {
        if (!isStr(raw.id) || !SAFE_ID.test(raw.id)) return NO;
        if (raw.success === false)
          return ok({
            type: "quackback:write-result",
            id: raw.id,
            success: false,
          });
        if (
          raw.success !== true ||
          !isStr(raw.preview) ||
          raw.preview.length > 202 ||
          !isStr(raw.conversationId) ||
          !SAFE_ID.test(raw.conversationId) ||
          !isStr(raw.messageId) ||
          !SAFE_ID.test(raw.messageId)
        )
          return NO;
        return ok({
          type: "quackback:write-result",
          id: raw.id,
          success: true,
          conversationId: raw.conversationId,
          messageId: raw.messageId,
          preview: raw.preview,
          avatarUrl: isStr(raw.avatarUrl) ? raw.avatarUrl : null,
        });
      }
      case "identify-result": {
        const base = parseIdentifyFields(raw, false);
        return base ? ok({ type, ...base } as OutboundMessage) : NO;
      }
      case "auth-change": {
        const user = raw.user === null ? null : parseUser(raw.user);
        return raw.user !== null && !user
          ? NO
          : ok({ type, user } as OutboundMessage);
      }
      case "unread":
        return isCount(raw.count)
          ? ok({ type, count: raw.count } as OutboundMessage)
          : NO;
      case "announce":
        return isStr(raw.entryId) &&
          SAFE_ID.test(raw.entryId) &&
          isStr(raw.title) &&
          raw.title.length >= 1 &&
          raw.title.length <= 300 &&
          isBool(raw.open)
          ? ok({
              type,
              entryId: raw.entryId,
              title: raw.title,
              open: raw.open,
            } as OutboundMessage)
          : NO;
      case "capture":
        return isStr(raw.id) && SAFE_ID.test(raw.id)
          ? ok({ type, id: raw.id } as OutboundMessage)
          : NO;
      case "event": {
        const payload = isStr(raw.name)
          ? parseEventPayload(raw.name, raw.payload)
          : null;
        return payload
          ? ok({ type, name: raw.name, payload } as OutboundMessage)
          : NO;
      }
      default:
        return NO;
    }
  },
};
