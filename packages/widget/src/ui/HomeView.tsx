import { useState, type ReactNode } from "react";
import { AvatarSetting } from "./AvatarSetting.js";
import { Avatar } from "./Avatar.js";
import { HomeTrending } from "./HomeTrending.js";
import { Icon } from "./Icon.js";
import { PortalLink } from "./PortalLink.js";
import { UpdateActions } from "./UpdateActions.js";
import { UpdateCard } from "./UpdateCard.js";
import type {
  FeedbackPost,
  UpdateEntry,
  WidgetTab,
  Conversation,
  WidgetViewProps,
} from "./types.js";
import type { MessageKey } from "./i18n/messages/en.js";
import { useT } from "./i18n/useT.js";

const REPLY_TIME = {
  minutes: "Usually replies in minutes.",
  hours: "Usually replies in a few hours.",
  day: "Usually replies within a day.",
} as const satisfies Record<string, MessageKey>;

export function HomeView({
  latest,
  navigate,
  compose,
  has = () => true,
  openUpdate,
  conversations,
  openConversation,
  feedback = [],
  openFeedback,
  onVoteFeedback,
  onReactToUpdate,
  onShareUpdate,
  teamAvailability,
  team,
  aiEnabled,
  replyTime,
  greeting,
  survey,
  openPortal,
  changeAvatar,
  offline,
}: {
  latest?: UpdateEntry;
  navigate: (tab: WidgetTab) => void;
  compose: (kind: "message" | "feedback", initialDraft?: string) => void;
  /** Whether the workspace turned a tab on: Home links only to those. */
  has?: (tab: WidgetTab) => boolean;
  openUpdate: (id: string) => void;
  conversations: readonly Conversation[];
  openConversation: (id: string) => void;
  feedback?: readonly FeedbackPost[];
  openFeedback?: (id: string) => void;
  onVoteFeedback?: WidgetViewProps["onVoteFeedback"];
  onReactToUpdate?: WidgetViewProps["onReactToUpdate"];
  onShareUpdate?: WidgetViewProps["onShareUpdate"];
  teamAvailability?: string;
  team?: WidgetViewProps["team"];
  aiEnabled?: boolean;
  replyTime?: WidgetViewProps["replyTime"];
  greeting?: WidgetViewProps["greeting"];
  /** A waiting survey, shown under the greeting. */
  survey?: ReactNode;
  /** Mails a portal sign-in link; only for a visitor that the host app identified. */
  openPortal?: WidgetViewProps["onOpenPortal"];
  /** Changes the identified visitor's picture. */
  changeAvatar?: WidgetViewProps["onChangeAvatar"];
  offline?: boolean;
}) {
  const t = useT();
  const [quickText, setQuickText] = useState("");
  const recent = has("messages")
    ? (conversations.find((item) => (item.unreadCount ?? 0) > 0) ??
      conversations[conversations.length - 1])
    : undefined;
  const openQuickMessage = () => {
    const trimmed = quickText.trim();
    compose("message", trimmed || undefined);
    if (trimmed) setQuickText("");
  };

  return (
    <div className={`qb-home${recent ? " qb-home-returning" : ""}`}>
      <h1>
        {greeting?.title ?? (
          <>
            {t("Hi there")} <span className="qb-wave">👋</span>
          </>
        )}
        <span>{greeting?.subtitle ?? t("How can we help?")}</span>
      </h1>
      {survey}
      {recent && (
        <button
          type="button"
          className="qb-resume"
          onClick={() => openConversation(recent.id)}
        >
          <Icon name="messages" />
          <span>
            <strong>
              {(recent.unreadCount ?? 0) > 0
                ? t("You have a new reply")
                : t("Continue your conversation")}
            </strong>
            <small>{recent.title}</small>
          </span>
          <Icon name="chevron" />
        </button>
      )}
      {has("messages") && (
        <div className="qb-contact-card">
          <span className="qb-team">
            <span className="qb-team-avatars">
              {team?.avatars.length ? (
                team.avatars.map((person) => (
                  <Avatar key={person.name} {...person} />
                ))
              ) : (
                <span className="qb-avatar qb-team-avatar">
                  <Icon name="messages" />
                </span>
              )}
              {aiEnabled && (
                <span className="qb-avatar qb-ai-avatar" aria-hidden="true">
                  <Icon name="robot" />
                </span>
              )}
            </span>
            {team?.online && (
              <span className="qb-online-dot" aria-hidden="true" />
            )}
          </span>
          <h2>{t("Send us a message")}</h2>
          <p>
            {teamAvailability ??
              ([
                team?.online ? t("We’re online now.") : "",
                !team?.online &&
                team?.withinOfficeHours === false &&
                team.nextOpenAt &&
                !Number.isNaN(new Date(team.nextOpenAt).getTime())
                  ? `We’re offline right now — leave a message and we’ll reply by email when we’re back ${new Date(team.nextOpenAt).toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" })}.`
                  : team?.waitEstimateLabel
                    ? `Usually replies in ${team.waitEstimateLabel}.`
                    : replyTime
                      ? t(REPLY_TIME[replyTime])
                      : "",
              ]
                .filter(Boolean)
                .join(" ") ||
                t("Ask a question or share what you need."))}
          </p>
          <div className="qb-message-prompt">
            <input
              type="text"
              value={quickText}
              placeholder={t("Write a message…")}
              aria-label={t("Send us a message")}
              onChange={(event) => setQuickText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  openQuickMessage();
                }
              }}
            />
            <button
              type="button"
              className="qb-send-icon"
              aria-label={t("Write a message…")}
              onClick={openQuickMessage}
            >
              <Icon name="arrow" />
            </button>
          </div>
        </div>
      )}
      {has("help") && (
        <button
          type="button"
          className="qb-quick-link"
          onClick={() => navigate("help")}
        >
          <Icon name="support" weight="fill" />
          <span>{t("Search for help")}</span>
          <Icon name="chevron" />
        </button>
      )}
      {has("feedback") && (
        <button
          type="button"
          className="qb-quick-link"
          onClick={() => compose("feedback")}
        >
          <Icon name="inbox" weight="fill" />
          <span>{t("Submit a request")}</span>
          <Icon name="chevron" />
        </button>
      )}
      {latest && has("updates") && (
        <section className="qb-latest">
          <div className="qb-section-label">
            <span>
              <Icon name="gift" />
              {t("Latest update")}
            </span>
            <button type="button" onClick={() => navigate("updates")}>
              {t("See all")} <Icon name="chevron" />
            </button>
          </div>
          <UpdateCard entry={latest} onOpen={() => openUpdate(latest.id)} />
          {(onReactToUpdate || onShareUpdate) && (
            <UpdateActions
              key={latest.id}
              entry={latest}
              onReact={offline ? undefined : onReactToUpdate}
              onShare={offline ? undefined : onShareUpdate}
            />
          )}
        </section>
      )}
      {has("feedback") && openFeedback && feedback.length > 0 && (
        <HomeTrending
          posts={feedback}
          onOpen={openFeedback}
          onSeeAll={() => navigate("feedback")}
          onVote={onVoteFeedback}
          offline={offline}
        />
      )}
      {openPortal && <PortalLink send={openPortal} />}
      {changeAvatar && <AvatarSetting change={changeAvatar} />}
    </div>
  );
}
