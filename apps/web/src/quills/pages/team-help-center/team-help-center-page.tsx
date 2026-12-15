import { helpCenterHomeUrl } from "../../core/help-center-url";
import { TeamStateView } from "../../team/team-state-view";
import { PageFrame } from "../../ui/page-frame";
import {
  buildDialogsProps,
  buildHeaderProps,
  buildHelpCenterNav,
  buildWorkspaceProps,
} from "./help-center-page-props";
import { HelpCenterDialogs } from "./parts/help-center-dialogs";
import { HelpCenterHeader } from "./parts/help-center-header";
import { HelpCenterWorkspace } from "./parts/help-center-workspace";
import { useHelpCenterState } from "./use-help-center-state";

export interface TeamHelpCenterPageProps {
  workspaceId: string;
  params: Record<string, string>;
  search: Record<string, unknown>;
}

/** Help Center authoring workspace: category tree, article list, peek, bulk actions, Trash, and redirects. */
export function TeamHelpCenterPage({
  workspaceId,
  search: raw,
}: TeamHelpCenterPageProps) {
  const s = useHelpCenterState(workspaceId, raw);
  const publicHome = helpCenterHomeUrl(
    workspaceId,
    window.location.origin,
    s.domains.data?.domains,
  );
  const nav = buildHelpCenterNav(s);

  return (
    <PageFrame
      titleKey="team-help-center.title"
      displayTitle={s.title}
      variant="app"
      landmark={false}
    >
      <HelpCenterHeader {...buildHeaderProps(s, publicHome)} />
      <TeamStateView loading={false} problem={null}>
        <HelpCenterWorkspace {...buildWorkspaceProps(workspaceId, s, nav)} />
      </TeamStateView>
      <HelpCenterDialogs {...buildDialogsProps(workspaceId, s, nav)} />
    </PageFrame>
  );
}
