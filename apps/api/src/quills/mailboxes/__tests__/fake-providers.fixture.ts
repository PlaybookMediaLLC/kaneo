import type { MailboxFolderRole } from "../../../database/quills/types";

export interface FakeRawEmail {
  id: string;
  threadId: string;
  folderRole: MailboxFolderRole;
  labels?: string[];
  isRead?: boolean;
  isStarred?: boolean;
  isSnoozed?: boolean;
  rawBytes: Uint8Array;
  rfcMessageId?: string;
}

export function buildTestEml(opts: {
  from: string;
  to: string[];
  cc?: string[];
  bcc?: string[];
  subject: string;
  messageId: string;
  inReplyTo?: string;
  references?: string[];
  date?: Date;
  text: string;
  html?: string;
  authResults?: string;
  arcAuthResults?: string;
}): Uint8Array {
  const lines = [
    `From: ${opts.from}`,
    `To: ${opts.to.join(", ")}`,
    ...(opts.cc?.length ? [`Cc: ${opts.cc.join(", ")}`] : []),
    ...(opts.bcc?.length ? [`Bcc: ${opts.bcc.join(", ")}`] : []),
    `Subject: ${opts.subject}`,
    `Message-ID: <${opts.messageId}>`,
    ...(opts.inReplyTo ? [`In-Reply-To: <${opts.inReplyTo}>`] : []),
    ...(opts.references?.length
      ? [`References: ${opts.references.map((r) => `<${r}>`).join(" ")}`]
      : []),
    `Date: ${(opts.date ?? new Date()).toUTCString()}`,
    ...(opts.authResults
      ? [`Authentication-Results: ${opts.authResults}`]
      : []),
    ...(opts.arcAuthResults
      ? [`ARC-Authentication-Results: ${opts.arcAuthResults}`]
      : []),
    "MIME-Version: 1.0",
  ];
  if (opts.html) {
    const boundary = "----=_Part_Test_12345";
    lines.push(
      `Content-Type: multipart/alternative; boundary="${boundary}"`,
      "",
    );
    lines.push(
      `--${boundary}`,
      "Content-Type: text/plain; charset=utf-8",
      "",
      opts.text,
    );
    lines.push(
      `--${boundary}`,
      "Content-Type: text/html; charset=utf-8",
      "",
      opts.html,
    );
    lines.push(`--${boundary}--`);
  } else {
    lines.push("Content-Type: text/plain; charset=utf-8", "", opts.text);
  }
  return new TextEncoder().encode(lines.join("\r\n"));
}

export interface FakeGmailState {
  email: string;
  historyId: number;
  expiredHistoryBelow: number;
  messages: Map<string, FakeRawEmail>;
  deletedMessageIds: Set<string>;
  historyEvents: Array<{
    id: number;
    messagesAdded?: string[];
    labelsAdded?: Array<{
      messageId: string;
      threadId: string;
      labelIds: string[];
    }>;
    labelsRemoved?: Array<{
      messageId: string;
      threadId: string;
      labelIds: string[];
    }>;
  }>;
  snoozedThreadIds: Set<string>;
  drafts: Map<string, { id: string; raw: string }>;
  sentMessages: Array<{
    id: string;
    raw: string;
    threadId?: string;
    rewrittenMessageId: string;
  }>;
  modifyCalls: Array<{ path: string; body: unknown }>;
  destructiveCalls: string[];
  accessToken: string;
  refreshToken: string;
  failInvalidGrant: boolean;
  failSendStatus: number | null;
}

export function createFakeGmailServer(email = "support@acme.test") {
  const state: FakeGmailState = {
    email,
    historyId: 100,
    expiredHistoryBelow: 0,
    messages: new Map(),
    deletedMessageIds: new Set(),
    historyEvents: [],
    snoozedThreadIds: new Set(),
    drafts: new Map(),
    sentMessages: [],
    modifyCalls: [],
    destructiveCalls: [],
    accessToken: "gmail-access-1",
    refreshToken: "gmail-refresh-1",
    failInvalidGrant: false,
    failSendStatus: null,
  };

  const json = (data: unknown, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: { "content-type": "application/json" },
    });

  const handleFetch = async (
    input: string | URL,
    init?: RequestInit,
  ): Promise<Response> => {
    const url = new URL(String(input));
    const method = (init?.method ?? "GET").toUpperCase();
    const bodyText =
      typeof init?.body === "string"
        ? init.body
        : init?.body instanceof Uint8Array
          ? Buffer.from(init.body).toString("utf8")
          : "";

    if (url.hostname === "oauth2.googleapis.com" && url.pathname === "/token") {
      if (state.failInvalidGrant) {
        return json({ error: "invalid_grant" }, 400);
      }
      state.accessToken = `gmail-access-${Date.now()}`;
      return json({
        access_token: state.accessToken,
        refresh_token: state.refreshToken,
        expires_in: 3600,
        token_type: "Bearer",
      });
    }

    if (method === "DELETE" && !url.pathname.includes("/drafts/")) {
      state.destructiveCalls.push(`${method} ${url.pathname}`);
    }
    if (url.pathname.endsWith("/trash")) {
      state.destructiveCalls.push(`${method} ${url.pathname}`);
    }

    const auth = new Headers(init?.headers).get("authorization");
    if (auth !== `Bearer ${state.accessToken}`) {
      return json(
        { error: { code: 401, message: "Invalid Credentials" } },
        401,
      );
    }

    if (url.pathname.endsWith("/users/me/profile")) {
      return json({
        emailAddress: state.email,
        historyId: String(state.historyId),
      });
    }

    if (url.pathname.endsWith("/users/me/history")) {
      const start = Number(url.searchParams.get("startHistoryId") ?? "0");
      if (start < state.expiredHistoryBelow) {
        return json({ error: { code: 404, message: "History expired" } }, 404);
      }
      const events = state.historyEvents.filter((e) => e.id > start);
      return json({
        historyId: String(state.historyId),
        history: events.map((e) => ({
          id: String(e.id),
          ...(e.messagesAdded?.length
            ? {
                messagesAdded: e.messagesAdded.map((id) => ({
                  message: {
                    id,
                    threadId: state.messages.get(id)?.threadId ?? id,
                  },
                })),
              }
            : {}),
          ...(e.labelsAdded?.length
            ? {
                labelsAdded: e.labelsAdded.map((l) => ({
                  message: { id: l.messageId, threadId: l.threadId },
                  labelIds: l.labelIds,
                })),
              }
            : {}),
          ...(e.labelsRemoved?.length
            ? {
                labelsRemoved: e.labelsRemoved.map((l) => ({
                  message: { id: l.messageId, threadId: l.threadId },
                  labelIds: l.labelIds,
                })),
              }
            : {}),
        })),
      });
    }

    if (
      url.pathname.endsWith("/users/me/threads") &&
      url.searchParams.get("q") === "in:snoozed"
    ) {
      return json({
        threads: [...state.snoozedThreadIds].map((id) => ({ id })),
      });
    }

    if (url.pathname.endsWith("/users/me/messages") && method === "GET") {
      const includeSpam = url.searchParams.get("includeSpamTrash") === "true";
      const list = [...state.messages.values()]
        .filter((m) => includeSpam || m.folderRole !== "spam")
        .map((m) => ({ id: m.id, threadId: m.threadId }));
      return json({ messages: list });
    }

    if (url.pathname.endsWith("/users/me/messages/send") && method === "POST") {
      if (state.failSendStatus) {
        return json(
          { error: { message: "Simulated send failure" } },
          state.failSendStatus,
        );
      }
      const payload = JSON.parse(bodyText) as {
        raw: string;
        threadId?: string;
      };
      const id = `gmail-sent-${state.sentMessages.length + 1}`;
      const rewrittenMessageId = `<gmail-rewritten-${id}@mail.gmail.com>`;
      state.sentMessages.push({
        id,
        raw: payload.raw,
        threadId: payload.threadId,
        rewrittenMessageId,
      });
      return json({ id, threadId: payload.threadId ?? `thr-${id}` });
    }

    const msgMatch = /\/users\/me\/messages\/([^/]+)$/.exec(url.pathname);
    if (msgMatch && method === "GET") {
      const id = decodeURIComponent(msgMatch[1]!);
      if (state.deletedMessageIds.has(id)) {
        return json({ error: { code: 404, message: "Not Found" } }, 404);
      }
      const sent = state.sentMessages.find((s) => s.id === id);
      if (sent && url.searchParams.get("format") === "metadata") {
        return json({
          id: sent.id,
          threadId: sent.threadId ?? `thr-${sent.id}`,
          payload: {
            headers: [{ name: "Message-ID", value: sent.rewrittenMessageId }],
          },
        });
      }
      const msg = state.messages.get(id);
      if (!msg)
        return json({ error: { code: 404, message: "Not Found" } }, 404);
      const labels = msg.labels ?? [
        msg.folderRole === "spam"
          ? "SPAM"
          : msg.folderRole === "sent"
            ? "SENT"
            : msg.folderRole === "archive"
              ? "ARCHIVE"
              : "INBOX",
        ...(msg.isRead ? [] : ["UNREAD"]),
        ...(msg.isStarred ? ["STARRED"] : []),
      ];
      return json({
        id: msg.id,
        threadId: msg.threadId,
        labelIds: labels,
        sizeEstimate: msg.rawBytes.byteLength,
        raw: Buffer.from(msg.rawBytes).toString("base64url"),
      });
    }

    if (url.pathname.endsWith("/modify") && method === "POST") {
      state.modifyCalls.push({
        path: url.pathname,
        body: JSON.parse(bodyText),
      });
      return json({ ok: true });
    }

    if (url.pathname.endsWith("/users/me/drafts") && method === "POST") {
      const payload = JSON.parse(bodyText) as { message: { raw: string } };
      const id = `draft-${state.drafts.size + 1}`;
      state.drafts.set(id, { id, raw: payload.message.raw });
      return json({ id, message: { id: `dmsg-${id}` } });
    }
    const draftMatch = /\/users\/me\/drafts\/([^/]+)$/.exec(url.pathname);
    if (draftMatch) {
      const id = decodeURIComponent(draftMatch[1]!);
      if (method === "PUT") {
        const payload = JSON.parse(bodyText) as { message: { raw: string } };
        state.drafts.set(id, { id, raw: payload.message.raw });
        return json({ id, message: { id: `dmsg-${id}` } });
      }
      if (method === "DELETE") {
        state.drafts.delete(id);
        return new Response(null, { status: 204 });
      }
    }

    return json(
      { error: `Unhandled Gmail route ${method} ${url.pathname}` },
      404,
    );
  };

  return { state, handleFetch };
}

export interface FakeM365State {
  tenantId: string;
  email: string;
  missingScope: boolean;
  accessToken: string;
  refreshToken: string;
  refreshCount: number;
  failInvalidGrant: boolean;
  expiredDeltaLinks: Set<string>;
  messages: Map<string, FakeRawEmail & { folderId: string }>;
  drafts: Map<string, { id: string; subject: string; body: string }>;
  mutations: Array<{
    method: string;
    path: string;
    prefer: string | null;
    body?: unknown;
  }>;
  destructiveCalls: string[];
  missingImmutableIdCount: number;
}

export function createFakeM365Server(opts?: {
  tenantId?: string;
  email?: string;
}) {
  const state: FakeM365State = {
    tenantId: opts?.tenantId ?? "11111111-2222-3333-4444-555555555555",
    email: opts?.email ?? "shared@contoso.test",
    missingScope: false,
    accessToken: "m365-access-1",
    refreshToken: "m365-refresh-1",
    refreshCount: 0,
    failInvalidGrant: false,
    expiredDeltaLinks: new Set(),
    messages: new Map(),
    drafts: new Map(),
    mutations: [],
    destructiveCalls: [],
    missingImmutableIdCount: 0,
  };

  const json = (data: unknown, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: { "content-type": "application/json" },
    });

  const handleFetch = async (
    input: string | URL,
    init?: RequestInit,
  ): Promise<Response> => {
    const url = new URL(String(input));
    const method = (init?.method ?? "GET").toUpperCase();
    const headers = (init?.headers ?? {}) as Record<string, string>;
    const bodyText =
      typeof init?.body === "string"
        ? init.body
        : init?.body instanceof Uint8Array
          ? Buffer.from(init.body).toString("utf8")
          : "";

    if (url.hostname === "login.microsoftonline.com") {
      if (state.failInvalidGrant) {
        return json(
          { error: "invalid_grant", error_description: "AADSTS70000" },
          400,
        );
      }
      state.refreshCount += 1;
      state.accessToken = `m365-access-${state.refreshCount + 1}`;
      state.refreshToken = `m365-refresh-${state.refreshCount + 1}`;
      return json({
        access_token: state.accessToken,
        refresh_token: state.refreshToken,
        expires_in: 3600,
      });
    }

    const auth = headers.authorization ?? headers.Authorization;
    if (auth !== `Bearer ${state.accessToken}`) {
      return json({ error: { code: "InvalidAuthenticationToken" } }, 401);
    }

    if (state.missingScope) {
      return json(
        {
          error: {
            code: "ErrorAccessDenied",
            message: "AccessIsDenied missing Mail.ReadWrite scope",
          },
        },
        403,
      );
    }

    const prefer = headers.prefer ?? headers.Prefer ?? null;
    if (prefer !== 'IdType="ImmutableId"') {
      state.missingImmutableIdCount += 1;
    }

    if (method === "DELETE" && !url.pathname.includes("/messages/draft-")) {
      state.destructiveCalls.push(`${method} ${url.pathname}`);
    }

    const folderMatch =
      /\/v1\.0\/(?:me|users\/[^/]+)\/mailFolders\/([^/]+)$/.exec(url.pathname);
    if (folderMatch && method === "GET") {
      const wellKnown = folderMatch[1]!.toLowerCase();
      return json({ id: `folder-${wellKnown}`, displayName: wellKnown });
    }

    const deltaMatch =
      /\/v1\.0\/(?:me|users\/[^/]+)\/mailFolders\/([^/]+)\/messages\/delta$/.exec(
        url.pathname,
      );
    if (deltaMatch && method === "GET") {
      const token = url.searchParams.get("$deltatoken");
      if (token && state.expiredDeltaLinks.has(token)) {
        return json({ error: { code: "SyncStateNotFound" } }, 410);
      }
      const folderId = deltaMatch[1]!;
      const items = [...state.messages.values()]
        .filter((m) => m.folderId === folderId)
        .map((m) => ({
          id: m.id,
          conversationId: m.threadId,
          isRead: Boolean(m.isRead),
          flag: { flagStatus: m.isStarred ? "flagged" : "notFlagged" },
          isDraft: m.folderRole === "drafts",
        }));
      return json({
        value: items,
        "@odata.deltaLink": `https://graph.microsoft.com${url.pathname}?$deltatoken=delta-${folderId}-${items.length}`,
      });
    }

    const mimeMatch =
      /\/v1\.0\/(?:me|users\/[^/]+)\/messages\/([^/]+)\/\$value$/.exec(
        url.pathname,
      );
    if (mimeMatch && method === "GET") {
      const id = decodeURIComponent(mimeMatch[1]!);
      const msg = state.messages.get(id);
      if (!msg) return json({ error: { code: "ErrorItemNotFound" } }, 404);
      return new Response(Buffer.from(msg.rawBytes), {
        status: 200,
        headers: { "content-type": "message/rfc822" },
      });
    }

    const moveMatch =
      /\/v1\.0\/(?:me|users\/[^/]+)\/messages\/([^/]+)\/move$/.exec(
        url.pathname,
      );
    if (moveMatch && method === "POST") {
      const id = decodeURIComponent(moveMatch[1]!);
      const payload = JSON.parse(bodyText) as { destinationId: string };
      state.mutations.push({
        method,
        path: url.pathname,
        prefer,
        body: payload,
      });
      const msg = state.messages.get(id);
      const nextId = prefer === 'IdType="ImmutableId"' ? id : `${id}-mutated`;
      if (msg) {
        msg.folderId = payload.destinationId;
        if (nextId !== id) {
          state.messages.delete(id);
          state.messages.set(nextId, { ...msg, id: nextId });
        }
      }
      return json({ id: nextId });
    }

    const msgActionMatch =
      /\/v1\.0\/(?:me|users\/[^/]+)\/messages\/([^/]+)$/.exec(url.pathname);
    if (msgActionMatch && method === "PATCH") {
      const payload = JSON.parse(bodyText);
      state.mutations.push({
        method,
        path: url.pathname,
        prefer,
        body: payload,
      });
      return json({ id: decodeURIComponent(msgActionMatch[1]!) });
    }
    if (msgActionMatch && method === "DELETE") {
      const id = decodeURIComponent(msgActionMatch[1]!);
      state.drafts.delete(id);
      return new Response(null, { status: 204 });
    }

    if (url.pathname.endsWith("/messages") && method === "POST") {
      const payload = JSON.parse(bodyText) as {
        subject?: string;
        body?: { content?: string };
      };
      const id = `draft-${state.drafts.size + 1}`;
      state.drafts.set(id, {
        id,
        subject: payload.subject ?? "",
        body: payload.body?.content ?? "",
      });
      state.mutations.push({
        method,
        path: url.pathname,
        prefer,
        body: payload,
      });
      return json({ id });
    }

    if (url.pathname.endsWith("/sendMail") && method === "POST") {
      state.mutations.push({
        method,
        path: url.pathname,
        prefer,
        body: bodyText,
      });
      return new Response(null, { status: 202 });
    }

    return json(
      { error: `Unhandled M365 route ${method} ${url.pathname}` },
      404,
    );
  };

  return { state, handleFetch };
}

export interface FakeImapMessage {
  uid: number;
  flags: Set<string>;
  rawBytes: Uint8Array;
}

export interface FakeImapFolder {
  path: string;
  specialUse?: string;
  uidValidity: number;
  messages: FakeImapMessage[];
}

export function createFakeImapServer() {
  const folders = new Map<string, FakeImapFolder>([
    [
      "INBOX",
      { path: "INBOX", specialUse: "\\Inbox", uidValidity: 1001, messages: [] },
    ],
    [
      "Sent",
      { path: "Sent", specialUse: "\\Sent", uidValidity: 1002, messages: [] },
    ],
    [
      "Archive",
      {
        path: "Archive",
        specialUse: "\\Archive",
        uidValidity: 1003,
        messages: [],
      },
    ],
    [
      "Junk",
      { path: "Junk", specialUse: "\\Junk", uidValidity: 1004, messages: [] },
    ],
    [
      "Drafts",
      {
        path: "Drafts",
        specialUse: "\\Drafts",
        uidValidity: 1005,
        messages: [],
      },
    ],
  ]);
  const calls: Array<{ op: string; folder?: string; detail?: unknown }> = [];
  const destructiveCalls: string[] = [];

  const session = {
    async list() {
      return [...folders.values()].map((f) => ({
        path: f.path,
        specialUse: f.specialUse,
      }));
    },
    async selectFolder(path: string) {
      const f = folders.get(path);
      if (!f) throw new Error(`Unknown IMAP folder: ${path}`);
      const maxUid = f.messages.reduce((max, m) => Math.max(max, m.uid), 0);
      return {
        uidValidity: BigInt(f.uidValidity),
        uidNext: maxUid + 1,
        highestModseq: BigInt(f.messages.length),
      };
    },
    /** Implements real RFC 3501 §6.4.8: `UID FETCH (lastUid+1):*` returns the highest existing message when lastUid >= maxUid! */
    async fetchRange(path: string, range: string): Promise<FakeImapMessage[]> {
      calls.push({ op: "fetch", folder: path, detail: range });
      const f = folders.get(path);
      if (!f || f.messages.length === 0) return [];
      const [startStr] = range.split(":");
      const start = Number(startStr ?? "1");
      const matched = f.messages.filter((m) => m.uid >= start);
      if (matched.length === 0 && range.endsWith(":*")) {
        // Exact RFC 3501 behavior (Chatwoot #5081): `N:*` always includes the highest UID!
        return [f.messages.at(-1)!];
      }
      return matched;
    },
    async moveMessage(fromPath: string, uid: number, toPath: string) {
      calls.push({ op: "move", folder: fromPath, detail: { uid, toPath } });
      const src = folders.get(fromPath);
      const dst = folders.get(toPath);
      if (!src || !dst) return;
      const idx = src.messages.findIndex((m) => m.uid === uid);
      if (idx === -1) return;
      const [msg] = src.messages.splice(idx, 1);
      const nextUid = dst.messages.reduce((m, r) => Math.max(m, r.uid), 0) + 1;
      dst.messages.push({ ...msg!, uid: nextUid });
    },
    async setFlags(
      path: string,
      uid: number,
      flags: string[],
      mode: "add" | "remove",
    ) {
      calls.push({ op: `flags:${mode}`, folder: path, detail: { uid, flags } });
      const msg = folders.get(path)?.messages.find((m) => m.uid === uid);
      if (!msg) return;
      for (const fl of flags) {
        if (mode === "add") msg.flags.add(fl);
        else msg.flags.delete(fl);
      }
    },
    async append(path: string, rawBytes: Uint8Array, flags: string[]) {
      calls.push({
        op: "append",
        folder: path,
        detail: { size: rawBytes.byteLength, flags },
      });
      const dst = folders.get(path);
      if (!dst) throw new Error(`Unknown folder ${path}`);
      const nextUid = dst.messages.reduce((m, r) => Math.max(m, r.uid), 0) + 1;
      dst.messages.push({ uid: nextUid, flags: new Set(flags), rawBytes });
      return nextUid;
    },
    async expunge(path: string) {
      destructiveCalls.push(`EXPUNGE ${path}`);
      throw new Error("Blanket EXPUNGE is forbidden");
    },
    async close() {},
  };

  return { folders, calls, destructiveCalls, session };
}
