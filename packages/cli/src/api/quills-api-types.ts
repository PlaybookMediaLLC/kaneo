import { Schema } from "effect";

const NullableString = Schema.NullOr(Schema.String);
const NullableNumber = Schema.NullOr(Schema.Number);
const OptionalNullableString = Schema.optionalKey(NullableString);

export function quillsPath(workspaceId: string, suffix: string): string {
  return `/api/quills/${encodeURIComponent(workspaceId)}${suffix}`;
}

export const QuillsContext = Schema.Struct({
  workspace: Schema.Struct({
    id: Schema.String,
    name: Schema.String,
    slug: Schema.String,
  }),
  actor: Schema.Struct({
    principalId: Schema.String,
    userId: Schema.String,
    workspaceId: Schema.String,
  }),
});
export type QuillsContext = typeof QuillsContext.Type;

export const QuillsModules = Schema.Struct({
  feedback: Schema.optionalKey(Schema.Boolean),
  roadmap: Schema.optionalKey(Schema.Boolean),
  changelog: Schema.optionalKey(Schema.Boolean),
  helpCenter: Schema.optionalKey(Schema.Boolean),
  supportInbox: Schema.optionalKey(Schema.Boolean),
  supportTickets: Schema.optionalKey(Schema.Boolean),
  statusPage: Schema.optionalKey(Schema.Boolean),
  surveys: Schema.optionalKey(Schema.Boolean),
  ai: Schema.optionalKey(Schema.Boolean),
});
export type QuillsModules = typeof QuillsModules.Type;

export const QuillsSettingsOverview = Schema.Struct({
  name: Schema.String,
  slug: Schema.String,
  modules: QuillsModules,
  areas: Schema.optionalKey(Schema.Array(Schema.String)),
});
export type QuillsSettingsOverview = typeof QuillsSettingsOverview.Type;

export const QuillsWidgetSettings = Schema.Struct({
  enabled: Schema.optionalKey(Schema.Boolean),
  position: Schema.optionalKey(Schema.String),
  defaultBoard: OptionalNullableString,
  launcherGreeting: Schema.optionalKey(Schema.String),
  launcherLabel: Schema.optionalKey(Schema.String),
});
export type QuillsWidgetSettings = typeof QuillsWidgetSettings.Type;

export const HelpCenterCategory = Schema.Struct({
  id: Schema.String,
  slug: Schema.String,
  name: Schema.String,
  description: OptionalNullableString,
  isPublic: Schema.optionalKey(Schema.Boolean),
  parentId: OptionalNullableString,
});
export type HelpCenterCategory = typeof HelpCenterCategory.Type;

export const HelpCenterCategoryPage = Schema.Struct({
  categories: Schema.Array(HelpCenterCategory),
  nextOffset: Schema.optionalKey(NullableNumber),
});

export const HelpCenterArticleSummary = Schema.Struct({
  id: Schema.String,
  slug: Schema.String,
  title: Schema.String,
  description: OptionalNullableString,
  status: Schema.optionalKey(Schema.String),
  publishedAt: Schema.optionalKey(Schema.NullOr(Schema.Unknown)),
  category: Schema.optionalKey(
    Schema.Struct({
      id: Schema.String,
      slug: Schema.String,
      name: Schema.String,
    }),
  ),
});
export type HelpCenterArticleSummary = typeof HelpCenterArticleSummary.Type;

export const HelpCenterArticlePage = Schema.Struct({
  articles: Schema.Array(HelpCenterArticleSummary),
  nextCursor: Schema.optionalKey(NullableString),
  hasMore: Schema.optionalKey(Schema.Boolean),
});

export const AssistantDocument = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  fileName: Schema.String,
  mimeType: Schema.String,
  characters: Schema.optionalKey(Schema.Number),
  createdAt: Schema.optionalKey(Schema.Unknown),
});
export type AssistantDocument = typeof AssistantDocument.Type;

export const AssistantDocumentList = Schema.Struct({
  items: Schema.Array(AssistantDocument),
});

export const SkillAssignments = Schema.Struct({
  agent: Schema.Boolean,
  copilot: Schema.Boolean,
});
export type SkillAssignments = typeof SkillAssignments.Type;

export const AssistantSkill = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  whenToUse: Schema.String,
  instructions: Schema.String,
  assignments: SkillAssignments,
  allowedTools: Schema.Array(Schema.String),
  enabled: Schema.Boolean,
  createdAt: Schema.optionalKey(Schema.Unknown),
  updatedAt: Schema.optionalKey(Schema.Unknown),
});
export type AssistantSkill = typeof AssistantSkill.Type;

export const AssistantSkillList = Schema.Struct({
  items: Schema.Array(AssistantSkill),
});

export const AssistantGuidanceRule = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  appliesWhen: NullableString,
  instruction: Schema.String,
  agent: Schema.String,
  enabled: Schema.Boolean,
  priority: Schema.Number,
  createdAt: Schema.optionalKey(Schema.Unknown),
  updatedAt: Schema.optionalKey(Schema.Unknown),
});
export type AssistantGuidanceRule = typeof AssistantGuidanceRule.Type;

export const AssistantGuidanceRuleList = Schema.Struct({
  items: Schema.Array(AssistantGuidanceRule),
});

export const EvalCaseDetail = Schema.Struct({
  id: Schema.String,
  category: Schema.String,
  passed: Schema.Boolean,
});
export type EvalCaseDetail = typeof EvalCaseDetail.Type;

export const AssistantEvalRun = Schema.Struct({
  id: Schema.String,
  channel: Schema.String,
  model: Schema.optionalKey(Schema.String),
  promptDigest: Schema.optionalKey(Schema.String),
  totalCases: Schema.Number,
  passedCases: Schema.Number,
  groundingScore: Schema.Number,
  escalationScore: Schema.Number,
  declineScore: Schema.Number,
  passed: Schema.Boolean,
  details: Schema.optionalKey(Schema.Array(EvalCaseDetail)),
  createdAt: Schema.optionalKey(Schema.Unknown),
});
export type AssistantEvalRun = typeof AssistantEvalRun.Type;

export const AssistantEvalRunList = Schema.Struct({
  items: Schema.Array(AssistantEvalRun),
});

export const AssistantConnector = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  slug: Schema.String,
  url: Schema.String,
  authMode: Schema.String,
  status: Schema.String,
  toolCount: Schema.Number,
  lastError: NullableString,
  updatedAt: Schema.optionalKey(Schema.NullOr(Schema.Unknown)),
});
export type AssistantConnector = typeof AssistantConnector.Type;

export const AssistantConnectorList = Schema.Struct({
  items: Schema.Array(AssistantConnector),
});

export const ConversationItem = Schema.Struct({
  id: Schema.String,
  status: Schema.String,
  priority: Schema.String,
  channel: Schema.String,
  source: Schema.optionalKey(Schema.String),
  subject: OptionalNullableString,
  lastMessagePreview: OptionalNullableString,
  lastMessageAt: Schema.optionalKey(Schema.Unknown),
  createdAt: Schema.optionalKey(Schema.Unknown),
  updatedAt: Schema.optionalKey(Schema.NullOr(Schema.Unknown)),
  visitorName: OptionalNullableString,
  visitorEmail: OptionalNullableString,
});
export type ConversationItem = typeof ConversationItem.Type;

export const ConversationPage = Schema.Struct({
  items: Schema.Array(ConversationItem),
  nextCursor: Schema.optionalKey(NullableString),
  hasMore: Schema.optionalKey(Schema.Boolean),
});

export const WorkspaceSearchResult = Schema.Struct({
  kind: Schema.String,
  id: Schema.String,
  title: Schema.String,
  excerpt: OptionalNullableString,
  subtitle: OptionalNullableString,
  updatedAt: Schema.optionalKey(Schema.NullOr(Schema.Unknown)),
  score: Schema.Number,
});
export type WorkspaceSearchResult = typeof WorkspaceSearchResult.Type;

export const WorkspaceSearchPage = Schema.Struct({
  results: Schema.Array(WorkspaceSearchResult),
  hasMore: Schema.optionalKey(Schema.Boolean),
});

export const ConversationMessage = Schema.Struct({
  id: Schema.String,
  senderType: Schema.String,
  isInternal: Schema.optionalKey(Schema.Boolean),
  authorName: OptionalNullableString,
  content: Schema.String,
  createdAt: Schema.optionalKey(Schema.Unknown),
});
export type ConversationMessage = typeof ConversationMessage.Type;

export const ConversationMessagePage = Schema.Struct({
  items: Schema.Array(ConversationMessage),
  nextCursor: Schema.optionalKey(NullableString),
  hasMore: Schema.optionalKey(Schema.Boolean),
});

export const ConversationTranscript = Schema.Struct({
  filename: Schema.String,
  mimeType: Schema.String,
  content: Schema.String,
  truncated: Schema.Boolean,
});
export type ConversationTranscript = typeof ConversationTranscript.Type;
