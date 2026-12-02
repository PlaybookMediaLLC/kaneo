import { useTranslation } from "react-i18next";
import type { GetTeamCountsResponse } from "../../../api/team/get-team-counts";
import { teamSections, type TeamModules } from "../../../team/nav";
import { SidebarItem } from "../../../team/sidebar-item";

export interface ViewLinksProps {
  workspaceId: string;
  /** The nav counts. A missing count shows nothing. */
  counts?: Partial<GetTeamCountsResponse>;
  /** Workspace module flags; disabled (`false`) modules are hidden. */
  modules?: TeamModules;
}

/** Every view of the teammate app by sidebar section, each with its count. */
export function ViewLinks({ workspaceId, counts, modules }: ViewLinksProps) {
  const { t } = useTranslation("quills");
  const sections = teamSections(workspaceId, counts, modules)
    .map((section) => ({
      ...section,
      views: section.items.filter((item) => item.id !== "overview"),
    }))
    .filter((section) => section.views.length > 0);
  return (
    <nav
      aria-label={t("team.home.views")}
      className="grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-3"
    >
      {sections.map((section) => (
        <section
          key={section.id}
          aria-label={t(section.labelKey)}
          className="rounded-lg border border-border p-2"
        >
          <p className="px-2 py-1 text-xs font-medium text-muted-foreground">
            {t(section.labelKey)}
          </p>
          <ul className="grid grid-cols-1 gap-0.5">
            {section.views.map((item) => (
              <li key={item.id}>
                <SidebarItem item={item} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </nav>
  );
}
