import { aiCustomerSupportPricing } from "./ai-customer-support-pricing";
import { aiSupportAgentOnYourOwnDocs } from "./ai-support-agent-on-your-own-docs";
import { changelogThatNotifiesCustomers } from "./changelog-that-notifies-customers";
import { closeTheFeedbackLoop } from "./close-the-feedback-loop";
import { connectSupportToEngineering } from "./connect-support-to-engineering";
import { customerFeedbackBoard } from "./customer-feedback-board";
import { githubIssuesKanbanBoard } from "./github-issues-kanban-board";
import { howManySupportToolsDoYouNeed } from "./how-many-support-tools-do-you-need";
import { howToSetUpAHelpCenter } from "./how-to-set-up-a-help-center";
import { prioritizeFeatureRequests } from "./prioritize-feature-requests";
import { publicRoadmap } from "./public-roadmap";
import { sharedInboxForSmallTeams } from "./shared-inbox-for-small-teams";
import { supportMetricsForProductTeams } from "./support-metrics-for-product-teams";
import { tellCustomersWhenTheirRequestShips } from "./tell-customers-when-their-request-ships";
import { turnSupportConversationsIntoProductFeedback } from "./turn-support-conversations-into-product-feedback";
import type { Guide } from "./types";
import { whyCustomerRequestsGetLost } from "./why-customer-requests-get-lost";

export type { Guide, GuideItem, GuideSection, GuideTable } from "./types";
export { guidePath } from "./types";

// Guides for people choosing or running customer support. The project-management guides
// that used to be listed here are retired; lib/redirects.ts moves their URLs on.
const all: Guide[] = [
  whyCustomerRequestsGetLost,
  turnSupportConversationsIntoProductFeedback,
  tellCustomersWhenTheirRequestShips,
  howManySupportToolsDoYouNeed,
  sharedInboxForSmallTeams,
  aiCustomerSupportPricing,
  howToSetUpAHelpCenter,
  aiSupportAgentOnYourOwnDocs,
  connectSupportToEngineering,
  supportMetricsForProductTeams,
  customerFeedbackBoard,
  prioritizeFeatureRequests,
  publicRoadmap,
  changelogThatNotifiesCustomers,
  closeTheFeedbackLoop,
  githubIssuesKanbanBoard,
];

export const guideList = all;

export const guides: Record<string, Guide> = Object.fromEntries(
  all.map((guide) => [guide.slug, guide]),
);

export function getGuide(slug: string) {
  return guides[slug];
}
