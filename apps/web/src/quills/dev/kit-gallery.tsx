import { ThreadViewersAvatars } from "../ui/inbox/thread-viewers-avatars";
import { ScheduledSendFooter } from "../ui/inbox/scheduled-send-footer";
import { SnoozePicker } from "../ui/inbox/snooze-picker";
import { SnoozeLabel } from "../ui/inbox/snooze-label";
import { ActionProblem } from "../ui/inbox/action-problem";
import { ScheduleSendMenu } from "../ui/inbox/schedule-send-menu";
import { ReplyGuardrailBanner } from "../ui/inbox/reply-guardrail-banner";
import { AttachmentPicker } from "../ui/attachment-picker";
import { BoardSelect } from "../ui/post/board-select";
import { CommentReactions } from "../ui/post/comment-reactions";
import { ReactionBar } from "../ui/reaction-bar";
import { ComposerDetails } from "../ui/post/composer-details";
import { ComposerFields } from "../ui/post/composer-fields";
import { FeedbackEditor } from "../ui/feedback-editor";
import { BoardFilters } from "../ui/board-filters";
import { BoardNavigation } from "../ui/board-navigation";
import { PortalSheetContent } from "../ui/portal-sheet-content";
import { PortalSelectContent } from "../ui/portal-select-content";
import { PortalMenuPopup } from "../ui/portal-menu-popup";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { portalHref } from "../core/portal-href";
import type { PortalProblemKind } from "../core/types";
import { PostSort } from "../ui/post/post-sort";
import { PostComposer } from "../ui/post/post-composer";
import { ComposerSignIn } from "../ui/post/composer-sign-in";
import { ComposerTitle } from "../ui/post/composer-title";
import { SimilarPosts } from "../ui/post/similar-posts";
import { StatusIcon } from "../ui/post/status-icon";
import { ArrowUpIcon } from "../ui/arrow-up-icon";
import { BrandIcon } from "../ui/brand-icon";
import { brandMarks } from "../ui/brand-marks";
import { PersonAvatar } from "../ui/person-avatar";
import { PageContext } from "../ui/page-context";
import { ShareActions } from "../ui/share-actions";
import { PortalDialogContent } from "../ui/portal-dialog-content";
import { ChangelogEntry } from "../ui/changelog-entry";
import { HelpBreadcrumb } from "../ui/help-breadcrumb";
import { HelpCenterHome } from "../ui/help-center-home";
import { PostList } from "../ui/post/post-list";
import { PostSidebar } from "../ui/post/post-sidebar";
import { PostComment } from "../ui/post/post-comment";
import { PostVoteButton } from "../ui/post/post-vote-button";
import { ConversationDetail } from "../ui/conversation/conversation-detail";
import { ConversationMessages } from "../ui/conversation/conversation-messages";
import { ConversationReplyForm } from "../ui/conversation/conversation-reply-form";
import { MarkdownContent } from "../ui/markdown-content";
import { ConfirmAction } from "../ui/confirm-action";
import { PageFrame } from "../ui/page-frame";
import { FormSelect } from "../ui/form-select";
import { PortalForm } from "../ui/portal-form";
import { PortalGate } from "../ui/portal-gate";
import { PortalNavigation } from "../ui/portal-navigation";
import { PortalShell } from "../ui/portal-shell";
import { ResultCard } from "../ui/result-card";
import { WidgetLinkPrompt } from "../ui/widget-link/widget-link-prompt";
import { StateView } from "../ui/state-view";
import { EmptyState } from "../ui/empty-state";
import { HeroOrbit } from "../ui/illustrations/hero-orbit";
import { RequestsArt } from "../ui/illustrations/requests-art";
import { SearchArt } from "../ui/illustrations/search-art";
import { RoadmapArt } from "../ui/illustrations/roadmap-art";
import { ChangelogArt } from "../ui/illustrations/changelog-art";
import { ConversationsArt } from "../ui/illustrations/conversations-art";
import { InsightsArt } from "../ui/illustrations/insights-art";
import { MembersArt } from "../ui/illustrations/members-art";
import { SurveysArt } from "../ui/illustrations/surveys-art";
import { TicketsArt } from "../ui/illustrations/tickets-art";
import { DuplicatesArt } from "../ui/illustrations/duplicates-art";
import { AutopilotArt } from "../ui/illustrations/autopilot-art";
import { HelpArt } from "../ui/illustrations/help-art";
import { IntegrationsArt } from "../ui/illustrations/integrations-art";
import { StartArt } from "../ui/illustrations/start-art";
import { SurveyCard } from "../ui/survey-card";
import { CommandPalette } from "../ui/inbox/command-palette";
import { Composer } from "../ui/inbox/composer";
import { IconButton } from "../ui/inbox/icon-button";
import { ConversationRow } from "../ui/inbox/conversation-row";
import { DateSeparator } from "../ui/inbox/date-separator";
import { DetailHeader } from "../ui/inbox/detail-header";
import { DetailLayout } from "../ui/inbox/detail-layout";
import { DetailPaneContext } from "../ui/inbox/detail-pane-context";
import { EmptySelection } from "../ui/inbox/empty-selection";
import { FloatingActionBar } from "../ui/inbox/floating-action-bar";
import { GroupedList } from "../ui/inbox/grouped-list";
import { ListHeader } from "../ui/inbox/list-header";
import { ListPane } from "../ui/inbox/list-pane";
import { ListResizer } from "../ui/inbox/list-resizer";
import { MessageBubble } from "../ui/inbox/message-bubble";
import { PostStatusIcon } from "../ui/inbox/post-status-icon";
import { PanelSection } from "../ui/inbox/panel-section";
import { PropertyRow } from "../ui/inbox/property-row";
import { RequestFilters } from "../ui/inbox/request-filters";
import { RequestRow } from "../ui/inbox/request-row";
import { PropertySelect } from "../ui/inbox/property-select";
import { RowBadge } from "../ui/inbox/row-badge";
import { BoardDot } from "../ui/inbox/board-dot";
import { EmojiMenu } from "../ui/inbox/emoji-menu";
import { SearchField } from "../ui/inbox/search-field";
import { ShowListButton } from "../ui/inbox/show-list-button";
import { StatusTabs } from "../ui/inbox/status-tabs";
import { SystemEvent } from "../ui/inbox/system-event";
import { CopyField } from "../ui/copy-field";
import { SettingSwitchRow } from "../ui/setting-switch-row";
import { NameDialog } from "../ui/name-dialog";
import { IntakeField } from "../ui/intake-field";
import { IntakeFields } from "../ui/intake-fields";
import { SettingSelect } from "../ui/setting-select";
import { TagList } from "../ui/tag-list";
import {
  Dialog,
  DialogTitle,
  DialogTrigger,
  Sheet,
  SheetTrigger,
  SheetHeader,
  SheetTitle,
  SheetPanel,
  Button,
  Menu,
  MenuItem,
  MenuTrigger,
  Input,
  Label,
  Field,
  FieldLabel,
  Checkbox,
  Select,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SettingsCard,
} from "../ui/upstream";

const problems: PortalProblemKind[] = [
  "authRequired",
  "noAccess",
  "notFound",
  "gone",
  "invalid",
  "conflict",
  "failed",
  "rateLimited",
];
const outcomes = {
  success: "core.gallery.success",
  failed: "core.gallery.failed",
  invalid: "core.gallery.invalid",
  rateLimited: "core.gallery.rateLimited",
} as const;

export function KitGallery() {
  const { t } = useTranslation("quills");
  const [empty, setEmpty] = useState(false);
  const [pending, setPending] = useState(false);
  const [voted, setVoted] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [outcome, setOutcome] = useState<keyof typeof outcomes>("success");
  const [text, setText] = useState("");
  const [listWidth, setListWidth] = useState(360);
  const [snoozing, setSnoozing] = useState(false);
  const [wakeTime, setWakeTime] = useState<string | null>(null);
  const [palette, setPalette] = useState(false);
  const [mode, setMode] = useState("reply");
  const [naming, setNaming] = useState(false);
  const demo = t("core.gallery.demo");
  const schema = z.object({
    message: z.string().min(1, t("core.gallery.required")),
    display: z.enum(["count", "hidden"]),
    boardId: z.string().optional(),
    customFields: z.record(z.string(), z.any()).optional(),
  });
  return (
    <PortalShell
      navigation={
        <PortalNavigation
          workspaceId="gallery"
          currentPath={portalHref("gallery")}
          nav={{
            tabs: {
              feedback: true,
              roadmap: true,
              changelog: true,
              help: true,
              support: true,
              status: true,
            },
            links: [],
          }}
        />
      }
      workspaceName={demo}
      branding={{
        logoUrl: null,
        theme: { themeMode: "user", light: {}, dark: {} },
        headerDisplayMode: "logo_and_name",
        headerDisplayName: null,
      }}
    >
      <PageFrame titleKey="core.gallery.title" landmark={false}>
        <ThreadViewersAvatars
          viewers={
            empty
              ? []
              : [
                  {
                    principalId: "gallery",
                    displayName: demo,
                    avatarUrl: null,
                    state: "replying",
                    updatedAt: new Date().toISOString(),
                  },
                ]
          }
        />
        <ReplyGuardrailBanner
          internalWarning={
            empty
              ? null
              : { flagged: true, reason: "mention", matchedMentions: ["@demo"] }
          }
          confirmingSend={confirmed}
          sending={pending}
          replyingTeammates={[]}
          canSwitchToNote
          onSwitchToNote={() => setMode("note")}
          onConfirmSendAnyway={() => setConfirmed(false)}
        />
        <ScheduleSendMenu
          disabled={pending}
          onSchedule={() => setConfirmed(true)}
        />
        <ScheduledSendFooter
          scheduledSendAt={new Date(Date.now() + 3600000).toISOString()}
          canManage
          recalling={pending}
          sendingNow={pending}
          onUndo={() => setConfirmed(false)}
          onSendNow={() => setConfirmed(true)}
        />
        <div className="grid gap-8">
          <section className="grid gap-4" aria-labelledby="gallery-states">
            <h2 id="gallery-states">{t("core.gallery.states")}</h2>
            <StateView loading>{null}</StateView>
            <StateView empty>{null}</StateView>
            <EmptyState
              art={<RequestsArt />}
              title={demo}
              description={demo}
              hint={{ keys: ["F"], label: demo }}
              actions={<Button>{demo}</Button>}
            />
            <div className="relative isolate flex flex-wrap gap-4 overflow-hidden rounded-xl border border-border p-4">
              <HeroOrbit />
              <RequestsArt />
              <SearchArt />
              <RoadmapArt />
              <ChangelogArt />
              <ConversationsArt />
              <TicketsArt />
              <DuplicatesArt />
              <AutopilotArt />
              <HelpArt />
              <IntegrationsArt />
              <StartArt />
              <MembersArt />
              <InsightsArt />
              <SurveysArt />
            </div>
            {problems.map((kind) => (
              <StateView
                key={kind}
                problem={{
                  kind,
                  retryAt:
                    kind === "rateLimited" ? Date.now() + 10000 : undefined,
                }}
                onRetry={() => {}}
              >
                {null}
              </StateView>
            ))}
            <PortalGate
              workspaceId="gallery"
              audience="public"
              portalEnabled={false}
              accessGranted={false}
              signedIn={false}
            >
              {null}
            </PortalGate>
            <PortalGate
              workspaceId="gallery"
              audience="signed-in"
              portalEnabled
              accessGranted={false}
              signedIn={false}
            >
              {null}
            </PortalGate>
            <PortalGate
              workspaceId="gallery"
              audience="portal"
              portalEnabled
              accessGranted={false}
              signedIn
            >
              {null}
            </PortalGate>
            <PortalGate
              workspaceId="gallery"
              audience="public"
              portalEnabled
              accessGranted
              signedIn
            >
              <p>{demo}</p>
            </PortalGate>
          </section>
          <section className="grid gap-4" aria-labelledby="gallery-actions">
            <h2 id="gallery-actions">{t("core.gallery.actions")}</h2>
            <ConfirmAction
              labelKey="core.gallery.confirm"
              onConfirm={async () => {
                setConfirmed(true);
              }}
            />
            <ConfirmAction
              disabled
              labelKey="core.gallery.confirm"
              onConfirm={async () => {}}
            />
            <WidgetLinkPrompt
              answer={null}
              onConfirm={async () => {}}
              onDecline={async () => {}}
              workspaceName={demo}
            />
            <WidgetLinkPrompt
              answer="linked"
              onConfirm={async () => {}}
              onDecline={async () => {}}
              workspaceName={demo}
            />
            <SettingsCard>
              <SettingSwitchRow
                title={demo}
                description={demo}
                checked={enabled}
                onCheckedChange={async (next) => setEnabled(next)}
              />
              <SettingSwitchRow
                title={demo}
                checked={false}
                locked={demo}
                onCheckedChange={async () => {}}
              />
            </SettingsCard>
            <CopyField label={demo} value="workspace_gallery_1" />
            <CopyField label={demo} value="wsec_gallery_secret_value" masked />
            <IntakeField
              field={{
                key: "contact",
                type: "text",
                label: t("ticketForms.short"),
                required: true,
                options: [],
              }}
              raw={text}
              change={(_key, value) => setText(String(value))}
            />
            <IntakeFields
              fields={[
                {
                  key: "consent",
                  type: "checkbox",
                  label: t("ticketForms.checkbox"),
                  required: false,
                  options: [],
                },
              ]}
              values={new Map([["consent", enabled]])}
              change={(_key, value) => setEnabled(Boolean(value))}
            />
            <SettingSelect
              label={demo}
              value={mode === "note" ? "note" : "reply"}
              options={[
                { value: "reply", label: t("core.gallery.success") },
                { value: "note", label: t("core.gallery.failed") },
              ]}
              onValueChange={async (next) => setMode(next)}
            />
            <TagList
              items={[{ id: "gallery_tag", name: demo, color: "currentColor" }]}
              copy={{
                title: "settings-product.tags.title",
                create: "settings-product.tags.new",
                createTitle: "settings-product.tags.createTitle",
                createText: "settings-product.tags.createText",
                rename: "settings-product.tags.rename",
                renameText: "settings-product.tags.renameText",
                name: "settings-product.tags.name",
                placeholder: "settings-product.tags.placeholder",
                taken: "settings-product.tags.taken",
                actions: "settings-product.tags.actions",
                delete: "settings-product.tags.delete",
                deleteTitle: "settings-product.tags.deleteTitle",
                deleteText: "settings-product.tags.deleteText",
                deleteFailed: "settings-product.tags.deleteFailed",
                emptyTitle: "settings-product.tags.emptyTitle",
                emptyText: "settings-product.tags.emptyText",
              }}
              maxLength={50}
              canManage
              onCreate={async () => undefined}
              onRename={async () => undefined}
              onDelete={async () => undefined}
            />
            <Button variant="outline" onClick={() => setNaming(true)}>
              {demo}
            </Button>
            <NameDialog
              open={naming}
              onOpenChange={setNaming}
              title={demo}
              description={demo}
              label={demo}
              maxLength={50}
              submitKey="settings-product.dialog.save"
              onSubmit={async () => setNaming(false)}
            />
            {confirmed ? <ResultCard titleKey="core.gallery.result" /> : null}
            <ResultCard titleKey="core.gallery.result">
              <p>{demo}</p>
            </ResultCard>
            <ResultCard titleKey="core.problem.failed" status="failed" />
            <Field>
              <FieldLabel htmlFor="gallery-outcome">
                {t("core.gallery.form")}
              </FieldLabel>
              <Select
                items={Object.entries(outcomes).map(([value, label]) => ({
                  value,
                  label: t(label),
                }))}
                value={outcome}
                onValueChange={(value) => {
                  if (value) setOutcome(value as keyof typeof outcomes);
                }}
              >
                <SelectTrigger id="gallery-outcome">
                  <SelectValue />
                </SelectTrigger>
                <PortalSelectContent>
                  <SelectGroup>
                    {Object.entries(outcomes).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {t(label)}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </PortalSelectContent>
              </Select>
            </Field>
            <PortalForm
              key={outcome}
              schema={schema}
              defaultValues={{
                message: "",
                display: "count",
                boardId: "gallery",
                customFields: {},
              }}
              submitKey="core.gallery.confirm"
              onSubmit={async () => {
                if (outcome === "success") {
                  setConfirmed(true);
                  return;
                }
                if (outcome === "invalid")
                  return {
                    kind: "invalid",
                    issues: [
                      { path: "message", message: t("core.gallery.required") },
                    ],
                  };
                return {
                  kind: outcome,
                  retryAt:
                    outcome === "rateLimited" ? Date.now() + 5000 : undefined,
                };
              }}
            >
              {(form) => (
                <>
                  <div>
                    <Label htmlFor="gallery-message">
                      {t("core.gallery.message")}
                    </Label>
                    <Input
                      id="gallery-message"
                      aria-invalid={Boolean(form.formState.errors.message)}
                      {...form.register("message")}
                    />
                    {form.formState.errors.message ? (
                      <p role="alert">
                        {String(form.formState.errors.message.message)}
                      </p>
                    ) : null}
                  </div>
                  <FormSelect
                    control={form.control}
                    name="display"
                    label={t("team-triage.voteDisplay")}
                    options={[
                      {
                        value: "count",
                        label: t("team-triage.voteDisplayCount"),
                      },
                      {
                        value: "hidden",
                        label: t("team-triage.voteDisplayHidden"),
                      },
                    ]}
                  />
                  <ComposerFields
                    form={form}
                    boards={[
                      {
                        id: "gallery",
                        fields: [
                          {
                            key: "plan",
                            label: demo,
                            type: "select",
                            required: true,
                            options: [demo],
                          },
                          {
                            key: "seats",
                            label: demo,
                            type: "number",
                            required: false,
                          },
                          {
                            key: "ok",
                            label: demo,
                            type: "checkbox",
                            required: false,
                          },
                        ],
                      },
                    ]}
                  />
                </>
              )}
            </PortalForm>
          </section>
          <section className="grid gap-4" aria-labelledby="gallery-content">
            <h2 id="gallery-content">{t("core.gallery.content")}</h2>
            <Label>
              <Checkbox checked={empty} onCheckedChange={setEmpty} />
              {t("core.gallery.empty")}
            </Label>
            <Label>
              <Checkbox checked={pending} onCheckedChange={setPending} />
              {t("core.gallery.pending")}
            </Label>
            <MarkdownContent content={t("core.gallery.markdown")} />
            <BoardNavigation
              boards={
                empty ? [] : [{ id: "board_test_1", name: demo, postCount: 3 }]
              }
              workspaceId="gallery"
              stages={[{ value: "planned", label: demo, color: null }]}
              stage={pending ? "planned" : ""}
              onStageChange={() => setPending(!pending)}
            />
            <BoardFilters
              boards={empty ? [] : [{ id: "board_test_1", name: demo }]}
              workspaceId="gallery"
              stages={[{ value: "planned", label: demo, color: null }]}
              stage={pending ? "planned" : ""}
              onStageChange={() => setPending(!pending)}
            />
            <BoardSelect
              name="gallery-board"
              boards={[{ id: "board_test_1", name: demo }]}
              value={empty ? undefined : "board_test_1"}
              onChange={() => {}}
            />
            <AttachmentPicker
              attachments={empty ? [] : [{ id: "file_1", name: demo }]}
              files={[]}
              onFilesChange={() => {}}
              onRemove={() => {}}
              onRemoveFile={() => {}}
            />
            <FeedbackEditor
              id="gallery-editor"
              value={demo}
              onChange={() => {}}
              maxLength={10000}
              attachments={[]}
              files={[]}
              onFilesChange={() => {}}
              onRemove={() => {}}
              onRemoveFile={() => {}}
            />
            <Sheet>
              <SheetTrigger render={<Button />}>{demo}</SheetTrigger>
              <PortalSheetContent>
                <SheetHeader>
                  <SheetTitle>{demo}</SheetTitle>
                </SheetHeader>
                <SheetPanel>{demo}</SheetPanel>
              </PortalSheetContent>
            </Sheet>
            <Menu>
              <MenuTrigger render={<Button variant="outline" />}>
                {demo}
              </MenuTrigger>
              <PortalMenuPopup>
                <MenuItem>{demo}</MenuItem>
              </PortalMenuPopup>
            </Menu>
            <Dialog>
              <DialogTrigger render={<Button variant="outline" />}>
                {demo}
              </DialogTrigger>
              <PortalDialogContent>
                <DialogTitle>{demo}</DialogTitle>
              </PortalDialogContent>
            </Dialog>
            <PostSort sort="votes" onSortChange={() => {}} />
            <PostComposer
              workspaceName={demo}
              boards={[{ id: "board_test_1", name: demo }]}
              signInHref={pending ? portalHref("gallery") : undefined}
              onTitleChange={() => {}}
              onSubmit={async () => setConfirmed(true)}
            />
            <ComposerSignIn href={portalHref("gallery")} />
            <ComposerTitle workspaceName={demo} />
            <SimilarPosts
              workspaceId="gallery"
              posts={
                empty
                  ? []
                  : [
                      {
                        id: "post_test_1",
                        title: demo,
                        voteCount: 3,
                        stage: "planned",
                      },
                    ]
              }
            />
            <p className="flex items-center gap-3">
              {["open", "planned", "in_progress", "shipped", null].map(
                (stage) => (
                  <StatusIcon key={String(stage)} stage={stage} />
                ),
              )}
              <ArrowUpIcon />
              <PersonAvatar name={empty ? null : demo} />
            </p>
            <p className="flex flex-wrap gap-2">
              {Object.keys(brandMarks).map((id) => (
                <BrandIcon key={id} id={id} className="size-4" />
              ))}
            </p>
            <ShareActions />
            <ShareActions compact />
            <HelpBreadcrumb
              items={[{ label: demo, href: portalHref("gallery", "hc") }]}
            />
            <HelpCenterHome
              workspaceId="gallery"
              locales={["en", "fr"]}
              categories={
                empty
                  ? []
                  : [
                      {
                        id: "kb_category_test_1",
                        name: demo,
                        description: pending ? demo : null,
                        icon: null,
                        articleCount: 3,
                        path: "hc",
                        parentId: null,
                      },
                    ]
              }
              popular={[{ id: "article_test_1", title: demo, path: "hc" }]}
              searchQuery=""
            />
            <ChangelogEntry
              workspaceId="gallery"
              entry={{
                id: "changelog_test_1",
                title: demo,
                content: t("core.gallery.markdown"),
                publishedAt: "2026-01-01T00:00:00.000Z",
                author: empty ? null : { name: demo, avatarUrl: null },
                categories: empty
                  ? []
                  : [{ id: "category_test_1", name: demo }],
                linkedPosts: empty
                  ? []
                  : [
                      {
                        id: "post_test_1",
                        title: demo,
                        voteCount: 3,
                        stage: "shipped",
                      },
                    ],
                requesterCount: empty ? 0 : 3,
              }}
              linkTitle={!pending}
            />
            <PostList
              posts={[]}
              workspaceId="gallery"
              canVote={false}
              canLoadMore={false}
              loadingMore={false}
              onLoadMore={() => {}}
              onVote={async () => {}}
            />
            <PostSidebar
              author={{ name: empty ? null : demo, avatarUrl: null }}
              createdAt="2026-01-01T00:00:00.000Z"
              status={empty ? null : { name: demo, color: "currentColor" }}
              stage={empty ? null : "planned"}
              board={{ name: demo, href: portalHref("gallery") }}
              following={pending}
              signInHref={empty ? portalHref("gallery") : undefined}
              onFollowChange={async (next) => setPending(next)}
              onEdit={() => setConfirmed(true)}
              onDelete={() => setEmpty(true)}
            />
            <ComposerDetails defaultValue={empty ? "" : demo} />
            <div className="flex items-center gap-3">
              <CommentReactions
                reactions={
                  empty ? [] : [{ emoji: "🚀", count: 1, reacted: voted }]
                }
                onReact={async (_emoji, reacted) => setVoted(reacted)}
              />
            </div>
            <ReactionBar
              reactions={
                empty ? [] : [{ emoji: "🎉", count: 2, reacted: voted }]
              }
              onReact={async (_emoji, reacted) => setVoted(reacted)}
            />
            <ul>
              <PostComment
                comment={{
                  id: "comment_test_1",
                  parentId: null,
                  content: demo,
                  author: { name: demo, avatarUrl: null, isTeamMember: true },
                  createdAt: "2026-01-01T00:00:00.000Z",
                  updatedAt: pending ? "2026-01-02T00:00:00.000Z" : null,
                  deleted: empty,
                  isAuthor: true,
                  canEdit: !pending,
                  canDelete: !pending,
                  pending,
                  reactions: [{ emoji: "❤️", count: 2, reacted: voted }],
                }}
                onEdit={() => setConfirmed(true)}
                onDelete={() => setEmpty(true)}
                onReact={async (_id, _emoji, liked) => setVoted(liked)}
                replyForm={() => <p>{demo}</p>}
              />
            </ul>
            <PostVoteButton
              voted={voted}
              voteCount={voted ? 1 : 0}
              disabled={pending}
              loading={pending}
              onVote={async (next) => setVoted(next)}
            />
            <ConversationDetail
              conversation={{
                subject: empty ? null : demo,
                status: pending ? "closed" : "open",
                isReadOnly: pending,
              }}
              teamTyping={pending}
            />
            <ConversationMessages
              messages={
                empty
                  ? []
                  : [
                      {
                        id: "message_test_1",
                        fromVisitor: true,
                        senderType: "customer",
                        author: null,
                        content: demo,
                        attachments: [],
                        createdAt: "2026-01-01T00:00:00.000Z",
                      },
                      {
                        id: "message_test_2",
                        fromVisitor: false,
                        senderType: "system",
                        author: null,
                        content: demo,
                        attachments: [{ name: "example.txt" }],
                        createdAt: "2026-01-01T00:00:00.000Z",
                      },
                      {
                        id: "message_test_3",
                        fromVisitor: false,
                        senderType: "user",
                        author: { name: demo },
                        content: demo,
                        attachments: [],
                        createdAt: "2026-01-01T00:00:00.000Z",
                      },
                    ]
              }
            />
            <ConversationReplyForm
              onSubmit={async () => {
                setConfirmed(true);
              }}
            />
            {/* RFC 0003 lane L2: in-app surveys. */}
            <SurveyCard
              survey={{
                type: "nps",
                question: demo,
                options: [],
                scale: { min: 0, max: 10 },
              }}
              done={confirmed}
              onSubmit={async () => {
                setConfirmed(true);
              }}
              onDismiss={() => setEmpty(true)}
            />
            {/* RFC 0004 revision 2: the inbox, request and thread parts. */}
            <Button onClick={() => setSnoozing(true)}>
              {t("team-conversations.snooze")}
            </Button>
            <SnoozeLabel until={wakeTime} />
            <ActionProblem
              problem={outcome === "failed" ? { kind: "failed" } : null}
            />
            {snoozing && (
              <SnoozePicker
                disabled={pending}
                onClose={() => setSnoozing(false)}
                onSelect={setWakeTime}
              />
            )}
            <ListHeader
              title={t("inbox.title")}
              headingLevel={2}
              filters={
                <MenuItem onClick={() => setEmpty(!empty)}>{demo}</MenuItem>
              }
              actions={
                <>
                  <SearchField
                    label={demo}
                    value={text}
                    onChange={setText}
                    shortcut={false}
                  />
                  <Button size="sm" onClick={() => setPalette(true)}>
                    {demo}
                  </Button>
                  <IconButton label={demo} onClick={() => setPalette(true)}>
                    <ArrowUpIcon />
                  </IconButton>
                </>
              }
            />
            <StatusTabs
              label={demo}
              tabs={[
                { value: "open", label: demo, count: 2 },
                { value: "all", label: t("inbox.unassigned") },
              ]}
              value={pending ? "all" : "open"}
              onChange={(value) => setPending(value === "all")}
            />
            <GroupedList
              label={demo}
              groups={[{ id: "requests", label: demo, items: [0, 0.5, 1] }]}
              getKey={(progress) => String(progress)}
              renderItem={(progress) => (
                <RequestRow
                  href={`#request_${progress}`}
                  onOpen={() => setVoted(!voted)}
                  title={demo}
                  icon={<PostStatusIcon progress={progress} />}
                  badges={[{ id: "stale", label: demo, tone: "error" }]}
                  votes={3}
                  comments={1}
                  board={demo}
                  boardId="board_demo"
                  time="2026-01-01T00:00:00.000Z"
                  person={{ name: demo }}
                />
              )}
            />
            <ListHeader
              title={demo}
              headingLevel={2}
              filters={
                <RequestFilters
                  boards={[{ id: "board_demo", label: demo }]}
                  statuses={[{ id: "status_demo", label: demo }]}
                  tags={[]}
                  checked={{ board: [], status: ["status_demo"], tags: [] }}
                  sort="newest"
                  onFacet={() => setEmpty(!empty)}
                  onSort={() => setEmpty(!empty)}
                  onClear={() => setEmpty(!empty)}
                />
              }
            />
            <RowBadge badge={{ id: "badge", label: demo, tone: "success" }} />
            <DetailPaneContext.Provider
              value={{
                hideList: () => undefined,
                showList: () => setVoted(!voted),
                panel: null,
              }}
            >
              <ShowListButton />
            </DetailPaneContext.Provider>
            <div
              id="gallery-list"
              className="relative h-10 w-full max-w-md rounded-lg border border-border px-3 py-2 text-sm"
            >
              {listWidth}
              <ListResizer
                label={t("inbox.resizeList")}
                controls="gallery-list"
                width={listWidth}
                onResize={setListWidth}
              />
            </div>
            <PropertySelect
              ghost
              label={demo}
              value="one"
              options={[
                { value: "one", label: demo },
                { value: "two", label: demo },
              ]}
              onChange={() => {}}
            />
            <span className="inline-flex items-center gap-1.5 text-xs">
              <BoardDot boardId="board_demo" />
              {demo}
            </span>
            <CommandPalette
              open={palette}
              onOpenChange={setPalette}
              label={demo}
              chip={demo}
              placeholder={demo}
              query={text}
              onQueryChange={setText}
              items={[demo]}
              getKey={(item) => item}
              renderItem={(item) => item}
              onSelect={() => setPalette(false)}
            />
            <div className="h-[36rem] overflow-hidden rounded-lg border border-border">
              <DetailLayout
                listLabel={t("inbox.title")}
                itemOpen={!empty}
                propertiesLabel={demo}
                properties={
                  <PanelSection title={demo} count={1}>
                    <PropertyRow label={demo}>
                      {t("inbox.unassigned")}
                    </PropertyRow>
                  </PanelSection>
                }
                list={
                  <ListPane
                    title={t("inbox.title")}
                    headingLevel={2}
                    empty={empty}
                    search={{ label: demo, value: text, onChange: setText }}
                  >
                    <ConversationRow
                      href="#row_1"
                      onOpen={() => setVoted(!voted)}
                      selected={voted}
                      person={{ name: demo }}
                      title={demo}
                      preview={demo}
                      time="2026-01-01T00:00:00.000Z"
                      assignee={pending ? { name: demo } : null}
                      badge={{ id: "resolved", label: demo, tone: "success" }}
                      unread={!confirmed}
                    />
                  </ListPane>
                }
              >
                {empty ? (
                  <EmptySelection title={demo} text={demo} />
                ) : (
                  <>
                    <DetailHeader
                      onBack={() => setEmpty(true)}
                      onPrevious={() => setVoted(false)}
                      onNext={() => setVoted(true)}
                    >
                      <h3 className="truncate font-semibold">{demo}</h3>
                    </DetailHeader>
                    <div className="grid flex-1 content-start gap-3 overflow-y-auto p-4">
                      <DateSeparator date="2026-01-01T00:00:00.000Z" />
                      <MessageBubble
                        kind="other"
                        author={{ name: demo }}
                        time="2026-01-01T00:00:00.000Z"
                      >
                        {demo}
                        <PageContext
                          context={
                            empty
                              ? null
                              : {
                                  pageUrl: "https://example.test/pricing",
                                  browser: "Chrome 150 on macOS",
                                }
                          }
                          className="mt-1 opacity-80"
                        />
                      </MessageBubble>
                      <MessageBubble
                        kind="self"
                        author={{ name: demo }}
                        time="2026-01-01T00:00:00.000Z"
                        failure={pending ? demo : null}
                      >
                        {demo}
                      </MessageBubble>
                      <MessageBubble
                        kind="note"
                        author={{ name: demo }}
                        time="2026-01-01T00:00:00.000Z"
                      >
                        {demo}
                      </MessageBubble>
                      <SystemEvent time="2026-01-01T00:00:00.000Z">
                        {demo}
                      </SystemEvent>
                    </div>
                    <div className="p-4">
                      <Composer
                        label={demo}
                        value={text}
                        onChange={setText}
                        onSend={() => setConfirmed(true)}
                        modes={[
                          { value: "reply", label: demo },
                          {
                            value: "note",
                            label: t("inbox.note"),
                            private: true,
                          },
                        ]}
                        mode={mode}
                        onModeChange={setMode}
                        tools={
                          <EmojiMenu
                            onPick={(emoji) => setText(text + emoji)}
                          />
                        }
                      />
                    </div>
                    <FloatingActionBar
                      label={demo}
                      actions={[
                        {
                          id: "reply",
                          label: demo,
                          shortcut: "r",
                          onSelect: () => setConfirmed(true),
                        },
                      ]}
                      primary={{
                        id: "accept",
                        label: demo,
                        onSelect: () => setPending(!pending),
                      }}
                      onPrevious={() => setVoted(false)}
                      onNext={() => setVoted(true)}
                    />
                  </>
                )}
              </DetailLayout>
            </div>
          </section>
        </div>
      </PageFrame>
    </PortalShell>
  );
}
