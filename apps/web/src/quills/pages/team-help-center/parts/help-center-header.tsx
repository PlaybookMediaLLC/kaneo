import { ExternalLink, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ListHeader } from "../../../ui/inbox/list-header";
import { SearchField } from "../../../ui/inbox/search-field";
import { Button } from "../../../ui/upstream";
import type {
  HelpCenterDisplayPrefs,
  HelpCenterSavedView,
} from "../help-center-views";
import { DisplayOptionsPopover } from "./display-options-popover";
import { HelpCenterFilterMenu } from "./help-center-filter-menu";

export interface HelpCenterHeaderProps {
  title: string;
  isTrash: boolean;
  isRedirects: boolean;
  status: "all" | "draft" | "published";
  authorId: string;
  authors: readonly { id: string; name: string }[];
  queryText: string;
  display: HelpCenterDisplayPrefs;
  canManualOrder: boolean;
  views: readonly HelpCenterSavedView[];
  publicHomeUrl: string;
  canCreate: boolean;
  onStatusChange: (status: "all" | "draft" | "published") => void;
  onAuthorChange: (authorId: string) => void;
  onQueryChange: (query: string) => void;
  onDisplayChange: (next: HelpCenterDisplayPrefs) => void;
  onApplyView: (view: HelpCenterSavedView) => void;
  onOpenSaveView: () => void;
  onRemoveView: (id: string) => void;
  onNewArticle: () => void;
}

/** Top header bar for TeamHelpCenterPage with filters, search, display options, public link, and create button. */
export function HelpCenterHeader(props: HelpCenterHeaderProps) {
  const { t } = useTranslation("quills");
  const showFilters = !props.isRedirects && !props.isTrash;

  return (
    <ListHeader
      title={props.title}
      filters={
        showFilters ? (
          <HelpCenterFilterMenu
            status={props.status}
            authorId={props.authorId}
            authors={props.authors}
            onStatusChange={props.onStatusChange}
            onAuthorChange={props.onAuthorChange}
          />
        ) : undefined
      }
      actions={
        <>
          {!props.isRedirects ? (
            <SearchField
              label={t("team-help-center.search")}
              value={props.queryText}
              onChange={props.onQueryChange}
              className="w-44 sm:w-56"
            />
          ) : null}
          {showFilters ? (
            <DisplayOptionsPopover
              display={props.display}
              onDisplayChange={props.onDisplayChange}
              canManualOrder={props.canManualOrder}
              views={props.views}
              onApplyView={props.onApplyView}
              onOpenSaveView={props.onOpenSaveView}
              onRemoveView={props.onRemoveView}
            />
          ) : null}
          <Button
            size="sm"
            variant="outline"
            render={
              <a href={props.publicHomeUrl} target="_blank" rel="noopener" />
            }
          >
            <ExternalLink aria-hidden="true" />
            <span className="max-md:sr-only">
              {t("team-help-center.viewOnHelpCenter")}
            </span>
          </Button>
          {props.canCreate ? (
            <Button size="sm" onClick={props.onNewArticle}>
              <Plus aria-hidden="true" />
              <span className="max-sm:sr-only">
                {t("team-help-center.newArticle")}
              </span>
            </Button>
          ) : null}
        </>
      }
    />
  );
}
