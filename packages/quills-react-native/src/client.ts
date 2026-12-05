import { solvePowChallenge } from "./pow.js";
import type {
  HandoffResult,
  KbAskRun,
  QuillsNativeConfig,
  QuillsUser,
  SentMessageResult,
  SupportConversation,
  SupportMessage,
  TeamPresence,
} from "./types.js";

export type IdentityProvider = () => Promise<string | null>;

export class QuillsNativeError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code?: string,
  ) {
    super(message);
    this.name = "QuillsNativeError";
  }
}

function randomKey(): string {
  return `msg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

/**
 * Headless React Native & Expo REST client for Kaneo's Quills Support Agent.
 * Keeps bearer tokens strictly in memory, merges anonymous sessions on sign-in,
 * revokes sessions server-side on `signOut()`, and solves PoW anti-spam challenges transparently.
 */
export class QuillsNativeClient {
  private readonly config: QuillsNativeConfig;
  private readonly identityToken?: IdentityProvider;
  private readonly fetchImpl: typeof fetch;
  private sessionToken: string | null = null;
  private anonymousToken: string | null = null;
  private user: QuillsUser | null = null;

  constructor(options: {
    config: QuillsNativeConfig;
    identityToken?: IdentityProvider;
    fetchImpl?: typeof fetch;
  }) {
    this.config = options.config;
    this.identityToken = options.identityToken;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  get currentUser(): QuillsUser | null {
    return this.user;
  }

  async connect(): Promise<QuillsUser | null> {
    await this.ensureSession();
    return this.user;
  }

  async refreshIdentity(): Promise<QuillsUser | null> {
    this.sessionToken = null;
    this.user = null;
    return this.connect();
  }

  async signOut(): Promise<void> {
    const active = this.sessionToken;
    this.sessionToken = null;
    this.anonymousToken = null;
    this.user = null;
    if (active) {
      await this.request({
        method: "DELETE",
        route: "/widget/session",
        bearer: active,
      }).catch(() => undefined);
    }
  }

  async unreadCount(): Promise<number> {
    const res = await this.call<{ unreadCount: number }>(
      "GET",
      "/widget/unread",
    );
    return res.unreadCount;
  }

  async conversations(params?: {
    cursor?: string;
    limit?: number;
  }): Promise<{ items: SupportConversation[]; nextCursor: string | null }> {
    const qs = new URLSearchParams();
    if (params?.limit) qs.set("limit", String(params.limit));
    if (params?.cursor) qs.set("cursor", params.cursor);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return this.call("GET", `/widget/conversations${suffix}`);
  }

  async startConversation(input: {
    content: string;
    subject?: string;
    attachmentIds?: string[];
    metadata?: Record<string, string>;
    idempotencyKey?: string;
  }): Promise<SentMessageResult> {
    const metadata = {
      ...this.config.defaultMetadata,
      ...input.metadata,
    };
    return this.call("POST", "/widget/conversations", {
      content: input.content,
      ...(input.subject && { subject: input.subject }),
      idempotencyKey: input.idempotencyKey ?? randomKey(),
      attachmentIds: input.attachmentIds ?? [],
      ...(Object.keys(metadata).length ? { metadata } : {}),
    });
  }

  async messages(
    conversationId: string,
    params?: { cursor?: string; limit?: number },
  ): Promise<{ items: SupportMessage[]; nextCursor: string | null }> {
    const qs = new URLSearchParams();
    if (params?.limit) qs.set("limit", String(params.limit));
    if (params?.cursor) qs.set("cursor", params.cursor);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return this.call(
      "GET",
      `/widget/conversations/${encodeURIComponent(conversationId)}/messages${suffix}`,
    );
  }

  async sendMessage(
    conversationId: string,
    input: {
      content: string;
      attachmentIds?: string[];
      metadata?: Record<string, string>;
      idempotencyKey?: string;
    },
  ): Promise<SentMessageResult> {
    const metadata = {
      ...this.config.defaultMetadata,
      ...input.metadata,
    };
    return this.call(
      "POST",
      `/widget/conversations/${encodeURIComponent(conversationId)}/messages`,
      {
        content: input.content,
        idempotencyKey: input.idempotencyKey ?? randomKey(),
        attachmentIds: input.attachmentIds ?? [],
        ...(Object.keys(metadata).length ? { metadata } : {}),
      },
    );
  }

  async handoffConversation(conversationId: string): Promise<HandoffResult> {
    return this.call(
      "POST",
      `/widget/conversations/${encodeURIComponent(conversationId)}/handoff`,
    );
  }

  async markConversationRead(
    conversationId: string,
    throughMessageId: string,
  ): Promise<{ unreadCount: number }> {
    return this.call(
      "PUT",
      `/widget/conversations/${encodeURIComponent(conversationId)}/read`,
      { throughMessageId },
    );
  }

  async askHelpCenter(question: string): Promise<KbAskRun> {
    return this.call("POST", "/widget/kb-ask", { question });
  }

  async helpCenterAnswer(runId: string): Promise<KbAskRun> {
    return this.call("GET", `/widget/kb-ask/${encodeURIComponent(runId)}`);
  }

  async teamPresence(): Promise<TeamPresence> {
    return this.request({ method: "GET", route: "/widget/presence" });
  }

  private urlFor(route: string): string {
    if (this.config.baseUrl && route.startsWith("/widget/")) {
      return `${this.config.baseUrl.replace(/\/+$/, "")}${route.slice("/widget".length)}`;
    }
    const origin = this.config.instanceUrl.replace(/\/+$/, "");
    return `${origin}/api/quills-public/${encodeURIComponent(this.config.workspace)}${route}`;
  }

  private async ensureSession(): Promise<string> {
    if (this.sessionToken) return this.sessionToken;
    const ssoToken = this.identityToken ? await this.identityToken() : null;
    if (ssoToken) {
      const res = await this.request<{
        sessionToken: string;
        user: QuillsUser;
      }>({
        method: "POST",
        route: "/widget/identify",
        body: {
          ssoToken,
          ...(this.anonymousToken
            ? { previousToken: this.anonymousToken }
            : {}),
        },
        bearer: this.anonymousToken ?? undefined,
      });
      this.anonymousToken = null;
      this.sessionToken = res.sessionToken;
      this.user = res.user;
      return res.sessionToken;
    }
    const anon = await this.request<{ sessionToken: string }>({
      method: "POST",
      route: "/widget/anonymous-session",
    });
    this.anonymousToken = anon.sessionToken;
    this.sessionToken = anon.sessionToken;
    this.user = null;
    return anon.sessionToken;
  }

  private async call<T>(
    method: string,
    route: string,
    body?: unknown,
  ): Promise<T> {
    const token = await this.ensureSession();
    try {
      return await this.request<T>({ method, route, body, bearer: token });
    } catch (err) {
      if (err instanceof QuillsNativeError && err.status === 401) {
        this.sessionToken = null;
        const fresh = await this.ensureSession();
        return this.request<T>({ method, route, body, bearer: fresh });
      }
      throw err;
    }
  }

  private shouldSolvePow(
    status: number,
    opts: { route: string; isChallengeRetry?: boolean },
    data: Record<string, unknown> | null,
  ): boolean {
    return (
      status === 403 &&
      !opts.isChallengeRetry &&
      opts.route !== "/widget/challenge" &&
      data?.code === "CHALLENGE_REQUIRED" &&
      data?.provider === "pow"
    );
  }

  private async solvePowHeaders(): Promise<Record<string, string> | null> {
    const ch = await this.request<{
      provider: string;
      token: string | null;
      difficulty: number | null;
    }>({ method: "POST", route: "/widget/challenge", isChallengeRetry: true });
    if (ch.provider !== "pow" || !ch.token || !ch.difficulty) return null;
    const nonce = await solvePowChallenge(ch.token, ch.difficulty);
    if (nonce === null) return null;
    return {
      "x-quills-challenge-provider": "pow",
      "x-quills-challenge-token": ch.token,
      "x-quills-challenge-nonce": nonce,
    };
  }

  private async request<T>(opts: {
    method: string;
    route: string;
    body?: unknown;
    bearer?: string;
    extraHeaders?: Record<string, string>;
    isChallengeRetry?: boolean;
  }): Promise<T> {
    const headers: Record<string, string> = {
      accept: "application/json",
      ...opts.extraHeaders,
    };
    if (opts.body !== undefined) headers["content-type"] = "application/json";
    if (opts.bearer) headers.authorization = `Bearer ${opts.bearer}`;

    const res = await this.fetchImpl(this.urlFor(opts.route), {
      method: opts.method,
      headers,
      ...(opts.body !== undefined && { body: JSON.stringify(opts.body) }),
    });
    const data = (await res.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (res.ok) return data as T;

    if (this.shouldSolvePow(res.status, opts, data)) {
      const powHeaders = await this.solvePowHeaders();
      if (powHeaders) {
        return this.request<T>({
          ...opts,
          extraHeaders: { ...opts.extraHeaders, ...powHeaders },
          isChallengeRetry: true,
        });
      }
    }
    const msg =
      typeof data?.message === "string" ? data.message : `HTTP ${res.status}`;
    const code = typeof data?.code === "string" ? data.code : undefined;
    throw new QuillsNativeError(res.status, msg, code);
  }
}
