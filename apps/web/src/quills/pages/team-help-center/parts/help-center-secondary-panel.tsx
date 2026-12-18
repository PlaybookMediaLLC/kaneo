import type { ListHelpCenterCategoriesResponse } from "../../../api/team/list-help-center-categories";
import type { HelpCenterTab, ListedArticle } from "../help-center-search";
import { HcFreshnessTab } from "./hc-freshness-tab";
import { HcInsightsTab } from "./hc-insights-tab";
import { HcSettingsTab } from "./hc-settings-tab";
import { RedirectRulesPanel } from "./redirect-rules-panel";

type Category = ListHelpCenterCategoriesResponse["categories"][number];

export interface HelpCenterSecondaryPanelProps {
  workspaceId: string;
  activeTab: Exclude<HelpCenterTab, "articles">;
  articles: readonly ListedArticle[];
  categories: readonly Category[];
  canManage: boolean;
  onDraft?: (term: string) => void;
}

/** Renders secondary Help Center sections (Redirect rules, Insights, Freshness, Settings). */
export function HelpCenterSecondaryPanel({
  workspaceId,
  activeTab,
  articles,
  categories,
  canManage,
  onDraft,
}: HelpCenterSecondaryPanelProps) {
  if (activeTab === "redirects") {
    return (
      <RedirectRulesPanel
        workspaceId={workspaceId}
        articles={articles}
        categories={categories}
        canManage={canManage}
      />
    );
  }
  if (activeTab === "insights") {
    return (
      <div className="p-4">
        <HcInsightsTab
          key={workspaceId}
          workspaceId={workspaceId}
          onDraft={onDraft}
        />
      </div>
    );
  }
  if (activeTab === "freshness") {
    return (
      <div className="p-4">
        <HcFreshnessTab workspaceId={workspaceId} />
      </div>
    );
  }
  return (
    <div className="p-4">
      <HcSettingsTab workspaceId={workspaceId} />
    </div>
  );
}
