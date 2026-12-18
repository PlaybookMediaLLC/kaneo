import { ProductFilter } from "./product-filter";
import { useNavigate } from "@tanstack/react-router";
import { Bookmark, BookmarkPlus, MessageSquarePlus, Zap } from "lucide-react";
import { Fragment, type ReactNode, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useTeamRuntime } from "../../team/runtime";
import { ListPane } from "../../ui/inbox/list-pane";
import {
  Button,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  useDebouncedValue,
} from "../../ui/upstream";
import {
  listHref,
  type ListContext,
  type SavedView,
  type Teammate,
} from "./conversation-list";
import {
  chooseFilter,
  filterValue,
  listFilters,
  listTitle,
  savedValue,
  viewRules,
} from "./list-filters";
import { AssistantCount } from "./parts/assistant-count";
import { SavedViewMenu } from "./saved-view-menu";
import { ChannelFilter } from "./parts/channel-filter";

export interface ConversationListPaneProps {
  workspaceId: string;
  context: ListContext;
  /** The saved views of the filter menu. */
  views: readonly SavedView[];
  products?: { id: string; name: string }[];
  people?: readonly Teammate[];
  myPrincipalId?: string;
  /** 1 on the list page; 2 beside an open conversation, which has the h1. */
  headingLevel: 1 | 2;
  onSearch: (search: string) => void;
  /** Opens the save view dialog. Without it the menu leaves the item out. */
  onSaveView?: () => void;
  /** The rows (ConversationRows) inside the page's TeamStateView. */
  children: ReactNode;
}

const QUEUE: ListContext = { view: "queue", status: "open" };

function useDebouncedSearch(
  initial: string,
  onSearch: (search: string) => void,
) {
  const [query, setQuery] = useState(initial);
  const debounced = useDebouncedValue(query.trim(), 300);
  const sent = useRef(debounced);
  useEffect(() => {
    if (debounced === sent.current) return;
    sent.current = debounced;
    onSearch(debounced);
  }, [debounced, onSearch]);
  return [query, setQuery] as const;
}

/**
 * The list pane of both conversation pages (design section 2): the title, the Queue pill,
 * the filter menu, New message, the search field and the rows that the page passes.
 */
export function ConversationListPane(props: ConversationListPaneProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const navigate = useNavigate();
  const go = (href: string) => void navigate({ href });
  const [query, setQuery] = useDebouncedSearch(
    props.context.search ?? "",
    props.onSearch,
  );
  const newMessage = t("team-conversations.newMessage.title");
  const saved = props.views.find((v) => v.id === props.context.savedView);
  const productId =
    String(
      saved?.filters.rules.find((r) => r.field === "product")?.value ??
        props.context.productId ??
        "",
    ) || undefined;
  return (
    <ListPane
      title={listTitle(props.context, props.views, t)}
      headingLevel={props.headingLevel}
      filters={filterItems(props, go, t)}
      actions={
        <>
          {saved && (
            <SavedViewMenu
              key={saved.id}
              view={saved}
              people={props.people ?? []}
              isCreator={Boolean(
                props.myPrincipalId &&
                props.myPrincipalId === saved.createdByPrincipalId,
              )}
              onDeleted={() =>
                go(listHref(props.workspaceId, { ...QUEUE, productId }))
              }
            />
          )}
          {/* The Queue view is the queue already. */}
          {props.context.view === "queue" ? null : (
            <Button
              variant="outline"
              size="sm"
              className="rounded-full"
              onClick={() =>
                go(
                  listHref(
                    props.workspaceId,
                    { ...QUEUE, productId },
                    { next: "true" },
                  ),
                )
              }
            >
              <Zap aria-hidden="true" />
              {t("team-conversations.views.queue")}
            </Button>
          )}
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={newMessage}
                  disabled={!team.permissions.update}
                  onClick={() =>
                    go(
                      listHref(props.workspaceId, props.context, {
                        new: "true",
                      }),
                    )
                  }
                />
              }
            >
              <MessageSquarePlus aria-hidden="true" />
            </TooltipTrigger>
            <TooltipContent>{newMessage}</TooltipContent>
          </Tooltip>
        </>
      }
      search={{
        label: t("team-conversations.search"),
        value: query,
        onChange: setQuery,
      }}
    >
      <div className="mb-1.5 px-1">
        <ProductFilter
          products={props.products}
          value={productId}
          onChange={(productId) =>
            go(
              listHref(props.workspaceId, {
                ...props.context,
                productId,
                savedView: saved?.filters.rules.some(
                  (r) => r.field === "product",
                )
                  ? undefined
                  : props.context.savedView,
              }),
            )
          }
        />
        <ChannelFilter
          value={props.context.channel}
          onChange={(channel) =>
            go(listHref(props.workspaceId, { ...props.context, channel }))
          }
        />
      </div>
      {props.children}
    </ListPane>
  );
}

function filterItems(
  props: ConversationListPaneProps,
  go: (href: string) => void,
  t: (key: string) => string,
) {
  return (
    <>
      <MenuRadioGroup
        value={filterValue(props.context)}
        onValueChange={(value) => {
          const next = chooseFilter(props.context, String(value));
          if (next) go(listHref(props.workspaceId, next));
        }}
      >
        {listFilters.map(({ id, labelKey, icon: Icon, group }) => (
          <Fragment key={id}>
            {group ? <MenuSeparator /> : null}
            <MenuRadioItem value={id}>
              <span className="flex items-center gap-2">
                <Icon aria-hidden="true" />
                {t(labelKey)}
                {id.startsWith("ai-") && (
                  <AssistantCount workspaceId={props.workspaceId} filter={id} />
                )}
              </span>
            </MenuRadioItem>
          </Fragment>
        ))}
        {props.views.length ? <MenuSeparator /> : null}
        {props.views.map((view) => (
          <MenuRadioItem key={view.id} value={savedValue(view.id)}>
            <span className="flex items-center gap-2">
              <Bookmark aria-hidden="true" />
              {view.name}
            </span>
          </MenuRadioItem>
        ))}
      </MenuRadioGroup>
      {props.onSaveView ? (
        <>
          <MenuSeparator />
          <MenuItem
            disabled={!viewRules(props.context)}
            onClick={props.onSaveView}
          >
            <BookmarkPlus aria-hidden="true" />
            {t("team-conversations.saveView.open")}
          </MenuItem>
        </>
      ) : null}
    </>
  );
}
