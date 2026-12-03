import type { ReactNode } from "react";
import type { Visual } from "@/lib/vignettes";
import { ApiRequest } from "./api-request";
import { AssistantAnswer } from "./assistant-answer";
import { AssistantHandoff } from "./assistant-handoff";
import { AssistantSources } from "./assistant-sources";
import { AssistantSummary } from "./assistant-summary";
import { AutopilotSignal } from "./autopilot-signal";
import { BrandWidget } from "./brand-widget";
import { DuplicatePair } from "./duplicate-pair";
import { EmailThread } from "./email-thread";
import { GithubIssue } from "./github-issue";
import { HelpDomain } from "./help-domain";
import { HelpKnowledge } from "./help-knowledge";
import { HelpLanguages } from "./help-languages";
import { HelpSuggestions } from "./help-suggestions";
import { KnowledgeGaps } from "./knowledge-gaps";
import { LoopChangelog } from "./loop-changelog";
import { LoopConversation } from "./loop-conversation";
import { LoopPost } from "./loop-post";
import { LoopRoadmap } from "./loop-roadmap";
import { LoopTask } from "./loop-task";
import { ReplyGuardrail } from "./reply-guardrail";
import { StatusBoard } from "./status-board";
import { TriageQueue } from "./triage-queue";

// Every vignette by key, so copy in lib/home.ts and lib/features.ts can name its picture.
export const vignettes: Record<Visual, ReactNode> = {
  "assistant-sources": <AssistantSources />,
  "assistant-answer": <AssistantAnswer />,
  "assistant-handoff": <AssistantHandoff />,
  "assistant-summary": <AssistantSummary />,
  "knowledge-gaps": <KnowledgeGaps />,
  "autopilot-signal": <AutopilotSignal />,
  "brand-widget": <BrandWidget />,
  "email-thread": <EmailThread />,
  "github-issue": <GithubIssue />,
  "api-request": <ApiRequest />,
  "triage-queue": <TriageQueue />,
  "duplicate-pair": <DuplicatePair />,
  "reply-guardrail": <ReplyGuardrail />,
  "help-languages": <HelpLanguages />,
  "help-domain": <HelpDomain />,
  "help-suggestions": <HelpSuggestions />,
  "help-knowledge": <HelpKnowledge />,
  "loop-conversation": <LoopConversation />,
  "loop-post": <LoopPost />,
  "loop-roadmap": <LoopRoadmap />,
  "loop-task": <LoopTask />,
  "loop-changelog": <LoopChangelog />,
  "status-board": <StatusBoard />,
};
