import { Effect, Schema } from "effect";
import { KaneoApi, type Query } from "./kaneo-api.js";
import {
  AssistantConnectorList,
  AssistantDocument,
  AssistantDocumentList,
  AssistantEvalRun,
  AssistantEvalRunList,
  AssistantGuidanceRuleList,
  AssistantSkill,
  AssistantSkillList,
  ConversationMessagePage,
  ConversationPage,
  ConversationTranscript,
  quillsPath,
  type SkillAssignments,
  WorkspaceSearchPage,
} from "./quills-api-types.js";

export const listAssistantDocuments = Effect.fnUntraced(function* (
  workspaceId: string,
) {
  const api = yield* KaneoApi;
  return yield* api.request(
    "GET",
    quillsPath(workspaceId, "/assistant/documents"),
    AssistantDocumentList,
  );
});

export const uploadAssistantDocument = Effect.fnUntraced(function* (
  workspaceId: string,
  body: {
    readonly title: string;
    readonly fileName: string;
    readonly mimeType: "text/plain" | "text/markdown";
    readonly content: string;
  },
) {
  const api = yield* KaneoApi;
  return yield* api.request(
    "POST",
    quillsPath(workspaceId, "/assistant/documents"),
    AssistantDocument,
    { body },
  );
});

export const listAssistantSkills = Effect.fnUntraced(function* (
  workspaceId: string,
) {
  const api = yield* KaneoApi;
  return yield* api.request(
    "GET",
    quillsPath(workspaceId, "/assistant/skills"),
    AssistantSkillList,
  );
});

export const createAssistantSkill = Effect.fnUntraced(function* (
  workspaceId: string,
  body: {
    readonly name: string;
    readonly whenToUse: string;
    readonly instructions: string;
    readonly assignments?: SkillAssignments;
    readonly allowedTools?: ReadonlyArray<string>;
    readonly enabled?: boolean;
  },
) {
  const api = yield* KaneoApi;
  return yield* api.request(
    "POST",
    quillsPath(workspaceId, "/assistant/skills"),
    AssistantSkill,
    { body },
  );
});

export const updateAssistantSkill = Effect.fnUntraced(function* (
  workspaceId: string,
  skillId: string,
  body: {
    readonly name?: string;
    readonly whenToUse?: string;
    readonly instructions?: string;
    readonly assignments?: SkillAssignments;
    readonly allowedTools?: ReadonlyArray<string>;
    readonly enabled?: boolean;
  },
) {
  const api = yield* KaneoApi;
  return yield* api.request(
    "PATCH",
    quillsPath(workspaceId, `/assistant/skills/${encodeURIComponent(skillId)}`),
    AssistantSkill,
    { body },
  );
});

export const listAssistantGuidanceRules = Effect.fnUntraced(function* (
  workspaceId: string,
  query?: { readonly agent?: "agent" | "copilot" },
) {
  const api = yield* KaneoApi;
  return yield* api.request(
    "GET",
    quillsPath(workspaceId, "/assistant/guidance-rules"),
    AssistantGuidanceRuleList,
    { query },
  );
});

export const listAssistantEvalRuns = Effect.fnUntraced(function* (
  workspaceId: string,
) {
  const api = yield* KaneoApi;
  return yield* api.request(
    "GET",
    quillsPath(workspaceId, "/assistant/eval-runs"),
    AssistantEvalRunList,
  );
});

export const runAssistantEval = Effect.fnUntraced(function* (
  workspaceId: string,
  body: {
    readonly channel:
      | "all"
      | "messenger"
      | "email"
      | "widget"
      | "voice"
      | "whatsapp"
      | "instagram"
      | "facebook_messenger"
      | "discord"
      | "sms";
  },
) {
  const api = yield* KaneoApi;
  return yield* api.request(
    "POST",
    quillsPath(workspaceId, "/assistant/eval-runs"),
    AssistantEvalRun,
    { body },
  );
});

export const listAssistantConnectors = Effect.fnUntraced(function* (
  workspaceId: string,
) {
  const api = yield* KaneoApi;
  return yield* api.request(
    "GET",
    quillsPath(workspaceId, "/assistant/connectors"),
    AssistantConnectorList,
  );
});

export const listConversations = Effect.fnUntraced(function* (
  workspaceId: string,
  query?: Query,
) {
  const api = yield* KaneoApi;
  return yield* api.request(
    "GET",
    quillsPath(workspaceId, "/conversations"),
    ConversationPage,
    { query },
  );
});

export const searchWorkspace = Effect.fnUntraced(function* (
  workspaceId: string,
  query: Query,
) {
  const api = yield* KaneoApi;
  return yield* api.request(
    "GET",
    quillsPath(workspaceId, "/search"),
    WorkspaceSearchPage,
    { query },
  );
});

export const getConversation = Effect.fnUntraced(function* (
  workspaceId: string,
  conversationId: string,
) {
  const api = yield* KaneoApi;
  return yield* api.request(
    "GET",
    quillsPath(
      workspaceId,
      `/conversations/${encodeURIComponent(conversationId)}`,
    ),
    Schema.Record(Schema.String, Schema.Unknown),
  );
});

export const listConversationMessages = Effect.fnUntraced(function* (
  workspaceId: string,
  conversationId: string,
  query?: Query,
) {
  const api = yield* KaneoApi;
  return yield* api.request(
    "GET",
    quillsPath(
      workspaceId,
      `/conversations/${encodeURIComponent(conversationId)}/messages`,
    ),
    ConversationMessagePage,
    { query },
  );
});

export const getConversationTranscript = Effect.fnUntraced(function* (
  workspaceId: string,
  conversationId: string,
) {
  const api = yield* KaneoApi;
  return yield* api.request(
    "GET",
    quillsPath(
      workspaceId,
      `/conversations/${encodeURIComponent(conversationId)}/transcript`,
    ),
    ConversationTranscript,
  );
});
