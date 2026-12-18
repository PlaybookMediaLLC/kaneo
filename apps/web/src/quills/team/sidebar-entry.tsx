import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { getTeamCountsQuery } from "../api/team/get-team-counts";
import {
  authClient,
  i18n,
  useActiveWorkspace,
  useSidebar,
  useWorkspacePermission,
} from "../ui/upstream";
import { AppBadge } from "./app-badge";
import { ProductSwitcher } from "./product-switcher";
import { useProductRouteMemory } from "./use-product-route-memory";

// The one seam in the upstream sidebar (app-sidebar.tsx). Renders the symmetric
// Projects | Feedback switcher right below the workspace selector. It is only a
// shortcut; the teammate API still enforces access to every Quills route.
export function QuillsSidebarEntry() {
  const { data: workspace } = useActiveWorkspace();
  const { canReadQuills } = useWorkspacePermission();
  const { setOpenMobile } = useSidebar();
  const { data: session } = authClient.useSession();
  const userId = session?.user?.id;
  const canRead = Boolean(workspace) && canReadQuills();
  const [, setI18nRev] = useState(0);

  useProductRouteMemory({
    userId,
    workspaceId: workspace?.id,
    experience: "projects",
    canSwitch: canRead,
  });

  // Read any cached Quills counts passively so Kaneo boards fire zero extra API
  // requests while still displaying live queue counts once hydrated.
  const cachedCounts = useQuery({
    ...getTeamCountsQuery(
      { param: { workspaceId: workspace?.id ?? "" } },
      { kind: "user", id: userId ?? "" },
    ),
    enabled: false,
  });

  // Load the Quills translation chunks lazily so the Kaneo main bundle stays small.
  useEffect(() => {
    if (!canRead || i18n.getResource("en-US", "quills", "team") !== undefined)
      return;
    let alive = true;
    void import("../i18n/load")
      .then(({ ensureQuillsI18n }) => ensureQuillsI18n())
      .then(() => {
        if (alive) setI18nRev((n) => n + 1);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [canRead]);

  if (!workspace) return null;

  // The desktop app's badge: every Kaneo page has this sidebar.
  const badge = session ? (
    <AppBadge
      workspaceId={workspace.id}
      viewer={{ kind: "user", id: session.user.id }}
      quills={canRead}
    />
  ) : null;

  if (!canRead) return badge;

  const feedbackCount = cachedCounts.data?.queueConversations ?? 0;

  return (
    <>
      {badge}
      <ProductSwitcher
        workspaceId={workspace.id}
        userId={userId}
        current="projects"
        feedbackCount={feedbackCount}
        onNavigate={() => setOpenMobile(false)}
        className="group-data-[collapsible=icon]:hidden"
      />
    </>
  );
}
