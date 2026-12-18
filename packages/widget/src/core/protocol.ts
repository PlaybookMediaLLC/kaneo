// Zero-dependency iframe boundary validators for the host facade (#316).

import { parseHexColor } from "./contrast.js";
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
      excerpt?: string;
      coverImageUrl?: string;
      categoryName?: string;
      categoryColor?: string;
      style?: "card" | "whisper" | "none";
      cta?: string;
    }
  | { type: "quackback:capture"; id: string }
  | EventMessage;

const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;
const NO = { success: false as const };
const ok = (data: OutboundMessage) => ({ success: true as const, data });

const isBool = (v: unknown): v is boolean => typeof v === "boolean";
const isCount = (v: unknown): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= 0;
const isId = (v: unknown): v is string => isStr(v) && SAFE_ID.test(v);
const optStr = (v: unknown) => v === undefined || isStr(v);
const nullStr = (v: unknown) => v === null || isStr(v);

const pickStrs = (o: Record<string, unknown>, keys: readonly string[]) => {
  const out: Record<string, string> = {};
  for (const k of keys) {
    if (!isStr(o[k])) return null;
    out[k] = o[k];
  }
  return out;
};

function parseUser(v: unknown): WidgetUser | null {
  if (!isRec(v)) return null;
  const base = pickStrs(v, ["id", "name", "email"]);
  if (!base || !base.id || (v.avatarUrl !== undefined && !nullStr(v.avatarUrl)))
    return null;
  return {
    ...(base as Pick<WidgetUser, "id" | "name" | "email">),
    ...(v.avatarUrl !== undefined && {
      avatarUrl: v.avatarUrl as string | null,
    }),
  };
}

function parseWarnings(raw: unknown): IdentifyWarning[] | null | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) return null;
  const warnings: IdentifyWarning[] = [];
  for (const item of raw) {
    const w = isRec(item) ? pickStrs(item, ["code", "field"]) : null;
    if (!w) return null;
    warnings.push(w as unknown as IdentifyWarning);
  }
  return warnings;
}

function parseIdentifyFields(
  raw: Record<string, unknown>,
  requireUser: boolean,
) {
  if (!isBool(raw.success) || !optStr(raw.error)) return null;
  const user =
    raw.user === null
      ? { user: null }
      : raw.user === undefined
        ? requireUser
          ? null
          : {}
        : ((u) => (u ? { user: u } : null))(parseUser(raw.user));
  const warnings = parseWarnings(raw.warnings);
  if (!user || warnings === null) return null;
  return {
    success: raw.success,
    ...user,
    ...(raw.error !== undefined && { error: raw.error as string }),
    ...(warnings !== undefined && { warnings }),
  };
}

function parseEventPayload(name: string, p: unknown): unknown {
  if (!isRec(p)) return null;
  switch (name) {
    case "ready":
    case "close":
      return {};
    case "open": {
      if (
        p.view !== undefined &&
        (!isStr(p.view) ||
          !(WIDGET_VIEWS as readonly string[]).includes(p.view))
      )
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
      return top && board && nullStr(p.statusId)
        ? { ...top, board, statusId: p.statusId }
        : null;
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
      return ids && nullStr(p.parentId)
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
    const wrap = (rest?: Record<string, unknown>) =>
      ok({ type, ...rest } as OutboundMessage);
    switch (type.slice(10)) {
      case "ready":
      case "close":
      case "logout-complete":
        return wrap();
      case "navigate":
        return isStr(raw.url) ? wrap({ url: raw.url }) : NO;
      case "expand":
        return isBool(raw.expanded) ? wrap({ expanded: raw.expanded }) : NO;
      case "write-result": {
        const { id, success, preview, conversationId, messageId, avatarUrl } =
          raw;
        if (!isId(id)) return NO;
        if (success === false) return wrap({ id, success });
        return success === true &&
          isStr(preview) &&
          preview.length <= 202 &&
          isId(conversationId) &&
          isId(messageId)
          ? wrap({
              id,
              success,
              conversationId,
              messageId,
              preview,
              avatarUrl: isStr(avatarUrl) ? avatarUrl : null,
            })
          : NO;
      }
      case "identify-result": {
        const base = parseIdentifyFields(raw, false);
        return base ? wrap(base) : NO;
      }
      case "auth-change": {
        const user = raw.user === null ? null : parseUser(raw.user);
        return raw.user !== null && !user ? NO : wrap({ user });
      }
      case "unread":
        return isCount(raw.count) ? wrap({ count: raw.count }) : NO;
      case "announce": {
        const { entryId, title, open, categoryColor, style } = raw;
        if (
          !isId(entryId) ||
          !isStr(title) ||
          !title.length ||
          title.length > 300 ||
          !isBool(open)
        )
          return NO;
        const out: Record<string, unknown> = { entryId, title, open };
        for (const [k, n] of [
          ["excerpt", 240],
          ["coverImageUrl", 2048],
          ["categoryName", 48],
          ["cta", 48],
        ] as const) {
          const v = raw[k];
          if (isStr(v) && v.length <= n) out[k] = v;
        }
        if (
          isStr(categoryColor) &&
          categoryColor.startsWith("#") &&
          parseHexColor(categoryColor)
        )
          out.categoryColor = categoryColor;
        if (style === "card" || style === "whisper" || style === "none")
          out.style = style;
        return wrap(out);
      }
      case "capture":
        return isId(raw.id) ? wrap({ id: raw.id }) : NO;
      case "event": {
        const payload = isStr(raw.name)
          ? parseEventPayload(raw.name, raw.payload)
          : null;
        return payload ? wrap({ name: raw.name, payload }) : NO;
      }
      default:
        return NO;
    }
  },
};
