export type QuillsMode = "full" | "support";
export type QuillsTab = "home" | "messages" | "help" | "feedback" | "updates";
export type QuillsTheme = "auto" | "light" | "dark";

export interface QuillsNativeConfig {
  /** Kaneo instance origin (e.g. `https://support.acme.com`). */
  instanceUrl: string;
  /** Kaneo workspace ID or slug. */
  workspace: string;
  /** Optional custom widget domain or proxy base URL (e.g. `https://help.acme.com/widget`). */
  baseUrl?: string;
  /** BCP-47 locale override. */
  locale?: string;
  /** Preset mode (`"support"` narrows tabs to support surfaces & opens to AI chat). */
  mode?: QuillsMode;
  /** Client-side tab narrowing (strictly hides tabs; never enables workspace-disabled tabs). */
  tabs?: Partial<Record<QuillsTab, boolean>>;
  allowedBoards?: string[];
  changelogCategories?: string[];
  fallbackEmail?: string;
  defaultMetadata?: Record<string, string>;
}

export interface QuillsUser {
  id: string;
  name: string;
  email: string | null;
  avatarUrl: string | null;
}

export interface MessageCitation {
  title: string;
  url: string;
  sourceType: string;
}

export interface SupportMessage {
  id: string;
  conversationId: string;
  fromVisitor: boolean;
  senderType: string;
  author: { name: string | null; avatarUrl: string | null } | null;
  content: string;
  createdAt: string;
  editedAt: string | null;
  fromAssistant: boolean;
  citations: MessageCitation[];
}

export interface SupportConversation {
  id: string;
  status: string;
  customerStatus?: string;
  isReadOnly: boolean;
  subject: string | null;
  preview: string | null;
  lastMessageAt: string;
  createdAt: string;
  unreadCount: number;
  csatRating: number | null;
}

export interface SentMessageResult {
  message: SupportMessage;
  conversation: SupportConversation;
  replayed: boolean;
}

export interface HandoffResult {
  handedOff: true;
  message: SupportMessage;
}

export interface KbAskRun {
  id: string;
  kind: string;
  status: "pending" | "succeeded" | "failed";
  output: {
    text: string | null;
    citations: Array<{ type: string; id: string; title: string }>;
  } | null;
  error: string | null;
  createdAt: string;
  finishedAt: string | null;
}

export interface TeamPresence {
  agentsOnline: boolean;
  withinOfficeHours: boolean;
}

export type QuillsOpenTarget =
  | { view: "home" | "chat" | "tickets" | "notifications" }
  | { view: "messages"; body?: string }
  | { view: "help"; query?: string; category?: string }
  | { view: "changelog"; entryId?: string }
  | { view: "new-post"; title?: string; body?: string; board?: string }
  | { conversationId: string }
  | { postId: string }
  | { articleId: string };
