import { UpdateCard } from "./UpdateCard.js";
import { UpdateActions } from "./UpdateActions.js";
import { UpdateSubscribeBar } from "./UpdateSubscribeBar.js";
import { Icon } from "./Icon.js";
import type { ContactEmail, UpdateEntry, WidgetViewProps } from "./types.js";
import { useLocale, useT } from "./i18n/useT.js";
import { updateDate } from "./message-time.js";

export function UpdatesView({
  entries,
  onOpen,
  onReact,
  onShare,
  subscribed,
  onSubscribe,
  contactEmail,
  onRequestContactEmail,
  onConfirmContactEmail,
  offline = false,
}: {
  entries: readonly UpdateEntry[];
  onOpen: (id: string) => void;
  onReact?: WidgetViewProps["onReactToUpdate"];
  onShare?: WidgetViewProps["onShareUpdate"];
  subscribed?: boolean;
  onSubscribe?: WidgetViewProps["onSubscribeUpdates"];
  contactEmail?: ContactEmail;
  onRequestContactEmail?: WidgetViewProps["onRequestContactEmail"];
  onConfirmContactEmail?: WidgetViewProps["onConfirmContactEmail"];
  offline?: boolean;
}) {
  const t = useT();
  const locale = useLocale();
  const subscribeBar = (
    <UpdateSubscribeBar
      subscribed={subscribed}
      onSubscribe={onSubscribe}
      contactEmail={contactEmail}
      onRequestContactEmail={onRequestContactEmail}
      onConfirmContactEmail={onConfirmContactEmail}
      offline={offline}
    />
  );

  return (
    <div className="qb-list-view qb-updates">
      <h1>{t("Updates")}</h1>
      {entries[0] ? (
        <>
          <UpdateCard
            entry={entries[0]}
            onOpen={() => onOpen(entries[0]!.id)}
          />
          <UpdateActions
            key={entries[0].id}
            entry={entries[0]}
            onReact={onReact}
            onShare={onShare}
          />
          {subscribeBar}
          {entries.length > 1 && (
            <>
              <h2 className="qb-section-label">{t("Earlier")}</h2>
              {entries.slice(1).map((entry) => (
                <button
                  type="button"
                  className="qb-earlier"
                  key={entry.id}
                  onClick={() => onOpen(entry.id)}
                >
                  <div>
                    <strong>{entry.title}</strong>
                    <span>{updateDate(entry, locale)}</span>
                  </div>
                  <Icon name="chevron" />
                </button>
              ))}
            </>
          )}
        </>
      ) : (
        <>
          {subscribeBar}
          <div className="qb-empty">
            <span className="qb-empty-icon">
              <Icon name="updates" />
            </span>
            <h2>{t("No updates yet.")}</h2>
            <p>{t("Check back soon for the latest news.")}</p>
          </div>
        </>
      )}
    </div>
  );
}
