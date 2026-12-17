# Quills database layer

Imported from `quackback/packages/db/src` at source commit `42ef2e01b2b48db87f1a9dadabbe6d57af0dd10c`.

## Ownership and identity

Kaneo owns authentication, user accounts, workspaces, membership and workspace
access. All 185 feature tables live in PostgreSQL schema `quills`.
Every table has a text `workspace_id` referencing Kaneo's workspace. Domain IDs
retain their UUID-backed TypeID representation. Keys, unique constraints and
feature foreign keys include workspace ownership. Two unique indexes are global
on purpose: `custom_domains_domain_unique` keeps a custom portal/help-center
domain in one workspace, and `email_sending_domains_verified_domain_unique`
(`email_sending_domains (domain) WHERE status = 'verified'`) keeps a verified
custom email sending domain in at most one workspace. Row security does not
filter a unique index.

Teammate actors in `principal` link directly to Kaneo through `kaneo_user_id`.
Membership creation and existing-member migration provision these actors atomically.
Membership removal preserves history but immediately removes request access and
legacy Quills role assignments. Rejoining reuses the actor ID. Kaneo name/avatar
changes update the actor; deleting the account anonymizes its historical actor.
Instance administrators retain Kaneo's existing cross-workspace override.

`customer_identity` retains customer/visitor profile data. Its optional text
`kaneo_user_id` links a profile to an existing Kaneo user. A trigger rejects a link
to a user outside the workspace, unless `withQuillsAudience` vouches for that user
in the same transaction (portal sign-in, see below). Domain principals and Quills
RBAC describe feature permissions; they never grant Kaneo workspace membership.

Use `withQuillsWorkspace({ workspaceId, userId }, callback)` with the user from
Kaneo's authenticated server context. The callback receives the scoped database
handle required by the imported runtime helpers. It checks membership and an
unarchived workspace, holds those rows while the transaction runs, sets a
transaction-local workspace, and switches to a restricted database role.
Feature routes must use `withQuillsRequest` from `src/quills/with-quills-request.ts`.
It checks Kaneo workspace access, the requested Quills action, API-key scopes,
and project visibility when a persisted project relationship is supplied. It then
opens the scoped database transaction and supplies the authenticated actor.
The raw database helper is for trusted server code, not a substitute for request
authorization. Feature-specific object ownership checks still belong to each handler.
Action, API-key scope and project grants are checked at request entry. An already
authorized request can finish after a concurrent grant change; the workspace
transaction does not provide commit-time revocation of those grants.

Trusted background jobs can import `withQuillsSystemWorkspace` from `client.ts`.
Never use that function with an unchecked workspace ID from a request. Partition
maintenance takes an administrative PostgreSQL Client and applies globally;
workspace callbacks cannot access partitions directly or execute DDL.

## Portal, widget and public callers

`withQuillsAudience({ workspace, kaneoUserId? }, callback)` in `client.ts` is the
trusted entry point for callers who are not workspace members. Its only caller is
`defineQuillsRoute` (routes with `audience: "portal" | "widget" | "public"`, mounted
at `/quills-public/{workspace}`), through the resolvers in `src/quills/framework/audience.ts`.

1. `workspace` is an ID or slug that the caller names. An ID match wins. A missing or
   archived workspace, or one that never initialized Quills, is rejected; the route
   returns 404. An anonymous caller never seeds a workspace.
2. It sets the transaction-local workspace and `SET LOCAL ROLE quills_runtime`, like
   the other helpers. It authorizes nothing else. It locks the workspace row only for
   a write (`lock`).
3. It never reads or writes `workspace_member` and never creates a teammate principal.
4. `kaneoUserId` is the signed-in Kaneo account from the session (decision D1), never
   request input. Migration `0010_customer_portal_link` lets the `customer_membership`
   trigger accept a new `customer_identity` row linked to that one account, so a portal
   customer needs no membership. An update never moves a link to a non-member. The resolver creates the customer profile and
   its principal (`principal.user_id`, role and type `user`) inside the transaction.
5. A widget session is a `kv_store` row keyed by the SHA-256 hash of its token. The
   raw token is returned once, by identify, and never stored. The row holds a
   fingerprint of the widget secret: rotating the secret or turning the widget off ends
   every session. Retention deletes expired rows.

Never call `withQuillsSystemWorkspace` for these callers, and never pass it a
workspace from a request.

### Signed machine callers

`withQuillsSigned(scope, callback)` in `client.ts` is the trusted entry point for
machine callers: provider webhooks, the mail provider and OAuth redirects. Its only
caller is `defineQuillsRoute` (routes with `audience: "signed"`, mounted at
`/quills-public/signed/...`), after a verifier in `src/quills/framework/signed.ts`.

1. There is no session, no customer principal and no teammate principal. The audit
   row of a change records a system actor.
2. The workspace comes from the credential, never from a body, query or path copy:
   - `{ integration }`: the workspace of that `integrations` row, read by the
     security-definer function `quills.integration_workspace(uuid)` (migration
     `0018_signed_integration_workspace`). Only the application credential may
     execute it; `PUBLIC` and `quills_runtime` may not. Migration
     `0019_integrations_id_index` indexes `integrations (id)` for this lookup. The verifier
     then reads the row's sealed secret under the workspace's RLS and checks the signature.
   - `{ workspace }`: an ID or slug that an instance credential named before any
     database access: the instance-signed OAuth state, or the mail provider
     signature over the receiving address.
3. Like `withQuillsAudience`, it rejects a missing, archived or uninitialized workspace,
   never reads `workspace_member` and authorizes nothing else. It locks the workspace row.
4. The route reads the raw body (at most 1 MiB) before any parser, checks the
   signature in constant time and only then parses the body.
5. A delivery receipt (`kv_store`, key `signed:<verifier>:<sha256 of the delivery ID>`,
   kept 30 days) commits with the handler's writes, so a replay is a 200 no-op and a
   failed handler leaves no receipt. Handlers ignore signed events older than 30 days.

`audience: "internal"` (the job waker) opens no transaction. `QUILLS_INTERNAL_TOKEN`
authorizes it with a constant-time comparison; without the variable the route is 404.

## Shared API and client foundation

`GET /quills/{workspaceId}/context` returns the existing Kaneo workspace and the
caller's Quills actor. It is available through the typed `@kaneo/libs` client.
The web `useQuillsWorkspace` hook uses the existing workspace selection and hides
cached context on permission loss, a denied response, session changes, or while
the route points to another workspace. Context cache keys include the authenticated
user, and the hook refreshes context on mount.
Feature screens can use this hook and the existing `useWorkspacePermission` hook.

Kaneo's role editor, API-key scopes and capability endpoint expose the `quills`
resource with `read`, `create`, `update`, `delete`, `manage_settings` and
`view_revenue` actions. Viewers read; members read/create/update/view_revenue; admins
and owners have all six actions. `view_revenue` (#79) covers customer revenue: without
it, revenue fields read as null, and revenue sorts, filters, totals, writes, segment
rules and the companies export column are refused or left out. Migration
`0033_quills_view_revenue` gives it to stored member and admin roles whose Quills actions
were still the previous default.
Existing default roles gain these actions only if their stored permissions match
the previous defaults exactly. Customized and custom roles remain unchanged;
owners can grant Quills access in the same Roles screen. Imported Quills role
catalogues are retained as feature data and do not authorize teammate requests.

Workspace names/slugs are canonical Kaneo fields. Database hooks keep initialized
Quills settings current and prevent Quills writes from overriding those fields.
Quills-specific portal branding remains separate configuration.

## Shared file lifecycle

Managed Quills uploads use Kaneo's configured storage provider and its existing
verified-upload/object-lock protocol. Originals must be registered in `files` or
the relevant document/export table; arbitrary remote URLs are not storage keys.
The lifecycle tracks originals, file/message previews, avatars, portal branding
(including `settings.widget_icon_key` for raster-only custom widget launcher
icons added in migration `0071_widget_icon_and_sending_domains`, indexed via
`settings_widget_icon_key_lookup_idx` and registered in all four storage SQL
functions and `STORAGE_FIELDS.settings`), assistant documents and exports.
Removing or replacing a reference queues cleanup in the same transaction. Workspace deletion also collects these keys through the
existing deletion flow. The cleanup worker retains any object still referenced by
either Kaneo or Quills, including another workspace.

Portal feedback attachments reuse `files.storage_key`. A file can belong to at
most one conversation message, feedback post or feedback comment; composite
workspace foreign keys enforce each parent relationship. Portal claims require
the uploader's principal, lock selected rows, and run in the authorized parent
mutation transaction. Download authorization follows the persisted parent,
including board visibility, moderation and deleted comments. Draft downloads are
uploader-only. Removing a file reference and hard-deleting its parent use the
existing cleanup trigger; soft-deleted feedback is inaccessible but retains its
references until deletion. Hourly retention removes registered unattached portal
and widget files, and teammate files of the `file` purpose (reply and note
attachments that were never sent), older than one day. Teammate post and changelog
images live only in content, so retention keeps them. Uploads abandoned before
registration are outside this reference retention path.

A restricted security-definer function exposes storage references to the platform
credential only. Its owner has a SELECT policy on the seven storage-bearing tables;
`quills_runtime` keeps workspace RLS and cannot call that platform function.
Migration credentials need trigger privileges on Kaneo's workspace/member/user
tables, profile/workspace SELECT, workspace-role UPDATE, and cleanup-queue INSERT
in addition to the original provisioning privileges. Triggers keep ordinary and
administrator mutation paths consistent without duplicating application hooks.

## Migration workflow

From `apps/api`:

```sh
pnpm db:generate:quills
pnpm db:migrate:quills
pnpm test:quills
```

Keep Kaneo's `drizzle` root SQL, journal and snapshots unchanged. Quills uses
`drizzle/quills`, its own snapshots/journal, and ledger
`quills_migrations.__drizzle_migrations`. The generator handles PostgreSQL's
column-specific SET NULL, partition declarations, forced RLS, and indexes that
must be built outside the migration transaction. Always use the Quills command
instead of invoking drizzle-kit directly for this lineage.

Startup runs existing Kaneo migrations and compatibility steps before Quills.
Quills runs through a dedicated direct connection, serializes with an advisory
lock, checks applied SQL hashes, applies its migrations, creates its restricted
runtime role, repairs invalid operational indexes, prepares partitions, verifies
postconditions, and reconciles reference data for existing active workspaces.
An error prevents API startup. New workspaces initialize their Quills settings and reference data atomically on
first scoped access; concurrent first requests serialize using a transaction lock.

PostgreSQL 15+ with pgvector (HNSW support) and pg_trgm is required. The migration
identity needs extension, schema and role provisioning privileges; ordinary
workspace operations run as `quills_runtime` (NOLOGIN, no superuser or RLS bypass).
Use a direct PostgreSQL endpoint, not transaction-mode PgBouncer; the lock is
session-scoped. Set `QUILLS_MIGRATION_DATABASE_URL` to a privileged direct
connection to the **same database** when the application pool uses a separate
credential. Migration grants `quills_runtime` to the user resolved from Kaneo's
`DATABASE_URL`/`POSTGRES_*`; it does not grant that user role-administration rights.
The application credential still needs the existing Kaneo schema/startup privileges,
including SELECT and row-lock permission (UPDATE on a column) on `workspace` and
`workspace_member` and `user` for membership and identity checks. Provisioning also
grants schema usage and execution of the storage-reference function directly to
the application credential; this works with NOINHERIT without granting raw table access.
Without the override, the existing single-credential provisioning mode is retained.
Daily partition maintenance uses this administrative connection at 00:07 UTC,
coordinates replicas with the migration lock, extends the seven-day window and
removes partitions older than 90 days. Failures use the existing scheduler's
error monitoring; startup repairs the forward window after downtime.
Known pooler hostnames are rejected, but arbitrary proxies cannot
be reliably identified from a URL.

The supplied Compose and Helm configurations use `pgvector/pgvector:0.8.7-pg16-bookworm`
([upstream image documentation](https://github.com/pgvector/pgvector#docker)).
For an existing `postgres:16-alpine` installation, back up and verify a logical
restore before changing images. Stop application writes, take a final logical
backup, and restore it into a **new** PostgreSQL 16 pgvector volume; Alpine and
Debian use different libc/collation implementations, so do not assume an in-place
volume swap preserves index ordering. Keep the old volume and backup for rollback.
Point the application at the restored database, run migrations, and verify health
and workspace isolation before resuming writes. Never run `down --volumes` or
remove the original volume as part of this upgrade. External PostgreSQL providers
must supply these extensions and the documented provisioning privileges before
application startup.

Migrations `0004_kaneo_platform` and `0005_platform_completion` add shared-table
projections and backfills. They hold write-conflicting locks on the affected
workspace, user, membership, project, task and team tables. Drizzle applies pending
SQL in one transaction, so these locks remain until that complete batch commits. Before deploying to a populated
installation, measure the migration on a restored copy with production-scale data
and schedule a maintenance window. `lock_timeout` limits acquiring locks, not the
backfill duration. Stop application writes, retain a verified backup and the old
application artifact, run the migration, and verify health before resuming writes.
If the migration fails, its transaction rolls back; if a committed upgrade must be
reverted, restore the verified backup rather than dropping Quills tables. Local
fixture tests do not establish a production maintenance-window duration.

Do not edit applied SQL. Add a new migration for changes. The database ledger
is independent from Kaneo's, so both streams can have migration number 0000.
Shared startup/build files and changes to referenced Kaneo tables can still need
reconciliation during upstream syncs. Do not use blanket merge drivers.

## Imported and replaced modules

Schema, types, RBAC catalogue, permission mirror, personal-domain data, seeds,
counter repair, visitor rollups, test-data filters and restore side-effect
settlement are adapted locally. Restore handling excludes Kaneo-owned auth
artifacts. Migration execution, version/readiness checks and partition maintenance
use Kaneo's PostgreSQL driver and the new migration history.

The source's login/session/account/verification, 2FA, SSO recovery, invitation,
and OAuth token stores are not duplicated. OAuth client metadata for third-party
apps and widget provenance remain domain data, not an alternative login system.
The source's sample-data generator and Docker reset script are intentionally not
installed: the latter deletes unrelated containers and volumes. No existing
Quackback data is transferred. The source manifest's missing queries directory
is not recreated with placeholder exports.

## Validation

`QUILLS_TEST_DATABASE_URL` enables real database tests. It must point to a
**disposable local PostgreSQL database whose name starts with `quills_`**.
Tests apply both migration histories and create/remove their own workspace
fixtures. Without this variable, database tests are skipped explicitly.
Schema ownership tests still run. API typecheck/build and scoped lint are also
required. Deployment must provide the same migration SQL and workspace package
builds as the local check; both Docker build definitions include these packages.


## Platform completion

Board/project and post/task links enforce workspace ownership. Native deletion
or cross-workspace movement removes the link, preserving feedback. Quills teams
can bind to Kaneo teams; canonical names and current workspace-member rosters
project automatically. Manage shared membership through Kaneo. Each workspace
has at most one active default Quills team.

New audit rows reference the canonical principal. The runtime role can insert and
read audit history, but cannot update or delete it. Canonical workspace deletion
still cascades. Storage cleanup now probes indexed object keys; workspace deletion
lists only that workspace's references. Canonical-user lookups have their own index.

`settings.catalogue_version` gates initialization. Increment `CATALOGUE_VERSION`
when defaults change. Startup rejects extra, missing, changed and noncontiguous
migration history. A migration-backed manifest checks types, defaults, constraints,
all ordinary and unique indexes, RLS, triggers and functions after restore. Operational index
expressions and predicates are compared with PostgreSQL-normalized definitions.
Before the strict manifest comparison, startup repairs missing or invalid known
operational indexes already recorded in the saved manifest. A known operational index
that the saved manifest does not list yet (its first build after the migration stopped)
is left out of the comparison, rebuilt, checked against its definition, and then recorded.
Startup does not recapture the manifest otherwise or repair unrelated schema drift.
Custom SQL migrations must finish with
`SELECT quills_migrations.capture_schema_manifest();`. Never recapture the manifest
to hide unexpected drift. Authorization remains at request entry; already-authorized
requests can complete during a concurrent role or project-grant change.

## Jobs and retention

Dynamic audience segments default to an hourly refresh. The segment API accepts
15 minutes, 1 hour, 6 hours, 24 hours or off. A new or edited scheduled segment
is due on the next worker tick. Migration `0079_segment_refresh` marks existing
live dynamic segments due unless their stored schedule explicitly disables it.
The scheduler lists workspaces with due segments in `quills.runnable_workspaces`.
Each sweep locks up to three rows, skipping rows locked by another worker.
The worker and manual evaluation share a single bounded membership calculation.
Unsupported stored rules and more than 10,000 matches preserve the previous
members. Both manual and scheduled runs record the problem and next retry
time, if enabled. Scheduled runs emit `segment.evaluated` only on membership
changes. A failed manual check commits its status before returning HTTP 409
and emits no membership event.
The evaluate-all route processes up to 25 segments immediately and queues the
remaining segments once, including any with periodic refresh disabled.

The event worker rechecks individual customers after identify, profile and
company membership changes. A change to a company rechecks up to 500 people
against company-based rules. Larger companies and any segments beyond the
first 100 are queued for a full refresh if periodic refresh is enabled.
If it is off, use a manual refresh for those larger updates. The worker still
rechecks individual profiles and locks the same segment rows as scheduled
refreshes and writes only dynamic memberships. Up to 20 membership changes
produce individual events. Larger sets produce one workspace summary.
Replaying the event with unchanged customer data produces no membership event.

The existing scheduler drains `quills.event` every ten seconds. Mutations record
audit, event and job rows atomically. Workers use `SKIP LOCKED`, five-minute fencing
leases, three attempts and bounded backoff. Missing jobs are recovered from the
outbox. Delivery sends only `QUILLS_CHANGED` cache invalidations through the existing
websocket adapter. Delivery is at least once; duplicate invalidations are harmless.
Clients must refetch current state after reconnecting. Other imported feature
queues are not executed. Mail, webhooks and other feature dispatch need registered
handlers when those features are connected.

Two operations queues run requested work after commit. `quills.domain_check` looks up the
TXT record of a stored custom domain (five-second cap) and activates the domain when the
record holds its value. It also verifies custom email sending domains in
`email_sending_domains` (migration `0071_widget_icon_and_sending_domains`, adding
`dkim_selector`, `provider`, `provider_region`, `provider_ref`, `failure_reason`, and
`failing_since`): every domain requires per-row ownership proof via `_quills-mail.<domain>`
TXT before AWS SES Easy DKIM or DNS-only/SMTP SPF+DKIM checks can mark it `verified`.
`quills.runnable_workspaces` includes both pending sending domains and periodic re-checks
of `verified` domains, automatically demoting a domain back to the platform sender
(`verified_at = NULL`) after 24 hours of answered DNS failures while tolerating transient
DNS timeouts. `quills.wipe` deletes a workspace's Quills feature data in one
transaction; a failure, or a lease that another worker took, rolls the whole wipe back for
the retry. The wipe keeps settings, the seeded catalogues, teammate actors, custom domains,
the outbox, the delivery ledger and audit history; it deletes all other Quills data,
configuration included. Storage triggers queue the removed object keys. A large wipe runs
inline in the drain loop and delays this instance's other Quills jobs until it ends.

RFC 0003 adds two kinds of feedback mail. `changelog.published` fans out a shipped notice to
the voters and status followers of the entry's linked posts (`jobs/handlers/shipped-mail.ts`),
one job per person. The sweeps queue the weekly digest (`jobs/handlers/digest.ts`): on the first
sweep of an ISO week (UTC), one `quills.mail` job per customer whose voted or followed posts
changed status in the week before. The status changes come from the audit history. A cursor in
`kv_store` (`digest:<week>`, expires after two weeks) keeps the place; the job key and the
delivery ledger key (`digest:<principal>:<week>`) stop a second mail. Migration
`0027_weekly_digest_sweep` makes `quills.runnable_workspaces` list a workspace with status
changes in the last week until its digest cursor is done.

`GET /quills/{workspaceId}/jobs` is paginated and omits payloads. The
`POST /quills/{workspaceId}/jobs/{jobId}/retry` endpoint requeues a failed registered
job and audits the operator. Both require `quills:manage_settings`. Link and team
routes apply shared permissions and API-key scopes. Typed web callers are in
`apps/web/src/fetchers/quills/platform.ts`.

Hourly retention removes published events after 90 days, terminal jobs after seven
days, and email/AI logs after 90 days, in batches of 1,000 per table/workspace.
It retains audit history, pending work, failed jobs with unpublished events, and
current-month billing logs. Expired export keys enter the existing storage-cleanup
flow. Archived workspaces receive retention but do not execute feature jobs.
With the log retention (90 days by default) it also removes help-center search
queries, finished integration sync attempts, and portal invites that are not
accepted and expired before that time, and cached post and comment translations
(`content_translations`, RFC 0003). The sync operation row, its operation key and
its result stay: the key stops a second external create. Unsubscribe tokens go 30
days after they expired or were used. Anonymous widget visitors (a principal and its
customer profile) go eight days after creation when no widget session is live, they
hold only what the session route wrote (no name, email, contact email, company,
block, external ID or attributes), and no foreign key references them. Every foreign
key to `principal` and `customer_identity` is read from the catalog. A cursor in
`kv_store` moves past the visitors that stay. Audit rows and events keep their text IDs.
Configure days (1–3650) with `QUILLS_EVENT_RETENTION_DAYS`,
`QUILLS_JOB_RETENTION_DAYS` and `QUILLS_LOG_RETENTION_DAYS`.

## Workspace transfer

From `apps/api`, explicitly set `QUILLS_TRANSFER_DATABASE_URL` to the target
platform database. The operator must be a current workspace member with
`quills:manage_settings`. These are operator commands, not upload endpoints.

```sh
pnpm db:transfer:quills --mode export --workspace WORKSPACE_ID --user USER_ID --file /private/path/workspace.json
pnpm db:transfer:quills --mode import --workspace EMPTY_WORKSPACE_ID --user USER_ID --file /private/path/workspace.json --mapping /private/path/mapping.json --dry-run
pnpm db:transfer:quills --mode import --workspace EMPTY_WORKSPACE_ID --user USER_ID --file /private/path/workspace.json --mapping /private/path/mapping.json
```

For the original single-workspace Quackback database, explicitly set
`QUILLS_SOURCE_DATABASE_URL` and run:

```sh
pnpm db:transfer:quills --mode export-legacy --file /private/path/legacy.json
```

Legacy extraction uses a read-only repeatable-read transaction. Platform exports
use a workspace snapshot. Files are created with mode 0600 and must not already
exist. Archives can include customer content and integration credentials; protect
them as private backups. The limit is 64 MiB and 100,000 rows per table. Larger
workspaces need a streaming migration.

The mapping JSON accepts `actors`, `projects`, `tasks`, `teams` and `storage` maps.
Actor keys are raw principal UUIDs from the archive, with canonical target user IDs
as values. Legacy staff require explicit mapping; existing Kaneo staff IDs may be
reused only for current target members. Native project/task/team links require
explicit source-ID to target-ID mappings. Customers do not create platform users.

Link lists use bounded pages (`offset`, `limit`, and `nextOffset`) so private-project
filtering cannot produce an unbounded parameter list.

Targets must contain no feature data beyond initialized defaults and canonical
staff actors. Imports hold an exclusive workspace lock, defer foreign keys until
all rows are present, and commit atomically. Dry runs execute the complete import
then roll back. Canonical profiles, workspace metadata and shared rosters are
reapplied. Runtime jobs, sessions, API keys, outbox history, `item_shares`, and
other ephemeral tables listed in `omittedTables` are excluded. Personal reply
presets and pending reply actions also stay on the source instance. A target with
saved reply preferences cannot be reset by import. `channel_accounts.config`
is redacted on export, and imported `email_sending_domains` rows are reset to
`status = 'pending'` (`verified_at = null`, provider metadata cleared) so ownership
must be re-verified on the target workspace without colliding with
`email_sending_domains_verified_domain_unique`. The translation cache
`content_translations` is excluded too: the target translates again on request.
The Teach-the-AI review state (`ai_knowledge_suggestions`, `ai_knowledge_questions`,
`ai_knowledge_sources`) is excluded: approved knowledge already transfers as assistant snippets.
Feedback signals, surveys and their responses, changelog reactions and changelog
read times transfer, as do the teammate-written changelog versions (`changelog_translations`). Their foreign keys are deferrable, like the older tables'. Restore settlement suppresses
pending external effects and records an audit entry. Unfinished integration operations
are cancelled or marked uncertain, workflows are interrupted, and pending approvals
expire. Historical page views within the 90-day retention window receive UTC daily
partitions inside the import transaction; dates outside that window are rejected.

Objects are not embedded or copied. Copy them to the configured target bucket
first and supply a `storage` key map when paths change. The importer derives keys
from data and locks each key before HEAD verification, retaining those locks through
commit or rollback so cleanup cannot remove a verified object. Keep source objects
until validation succeeds. Feature IDs, ticket numbers and public help-center URL
IDs are preserved. Their shared allocators advance under a transactional lock and
roll back during dry runs; internal numeric telemetry IDs are regenerated.
This workspace transfer does not replace full database backups.

A local synthetic fixture projected 10,000 memberships across 100 workspaces in
46.8 seconds. The indexed canonical-user lookup took 0.143 ms, and an indexed
file-key lookup across 10,000 files took 0.048 ms. These PostgreSQL 18 measurements
confirm the lookup plans, not a production migration window. PostgreSQL 16 CI and
a restored production-scale rehearsal remain rollout gates.

## Table ownership inventory

All entries are workspace-owned, including per-workspace reference catalogues.

| Table | Source schema module |
|---|---|
| `post_activity` | `activity.ts` |
| `agent_skills` | `agent-skills.ts` |
| `ai_usage_log` | `ai-usage-log.ts` |
| `ai_knowledge_suggestions` | `knowledge-suggestions.ts` |
| `ai_knowledge_questions` | `knowledge-suggestions.ts` |
| `ai_knowledge_sources` | `knowledge-suggestions.ts` |
| `analytics_daily_stats` | `analytics.ts` |
| `analytics_top_posts` | `analytics.ts` |
| `api_keys` | `api-keys.ts` |
| `apps` | `apps.ts` |
| `assistant_events` | `assistant-events.ts` |
| `assistant_guidance_rules` | `assistant-guidance.ts` |
| `assistant_pending_actions` | `assistant-pending-actions.ts` |
| `assistant_tool_calls` | `assistant-tool-calls.ts` |
| `assistant_web_sources` | `assistant-web-sources.ts` |
| `assistant_involvements` | `assistant.ts` |
| `assistant_snippets` | `assistant.ts` |
| `assistant_documents` | `assistant.ts` |
| `audit_log` | `audit-log.ts` |
| `customer_identity` | `auth.ts` |
| `settings` | `auth.ts` |
| `principal` | `auth.ts` |
| `oauth_client` | `auth.ts` |
| `widget_origin_session` | `auth.ts` |
| `widget_identified_session` | `auth.ts` |
| `boards` | `boards.ts` |
| `board_projects` | `platform-links.ts` |
| `post_tasks` | `platform-links.ts` |
| `roadmaps` | `boards.ts` |
| `roadmap_columns` | `boards.ts` |
| `post_tags` | `boards.ts` |
| `changelog_categories` | `changelog-categories.ts` |
| `changelog_entry_categories` | `changelog-categories.ts` |
| `changelog_subscriptions` | `changelog-subscriptions.ts` |
| `changelog_entries` | `changelog.ts` |
| `changelog_entry_posts` | `changelog.ts` |
| `changelog_reactions` | `changelog-engagement.ts` |
| `changelog_reads` | `changelog-engagement.ts` |
| `changelog_translations` | `changelog-translations.ts` |
| `email_sending_domains` | `channel-accounts.ts` |
| `channel_accounts` | `channel-accounts.ts` |
| `channel_identities` | `channel-identities.ts` |
| `conversation_outbound_emails` | `channel-identities.ts` |
| `channel_threads` | `channel-threads.ts` |
| `companies` | `companies.ts` |
| `company_attribute_definitions` | `company-attributes.ts` |
| `connectors` | `connectors.ts` |
| `conversation_attribute_definitions` | `conversation-attributes.ts` |
| `conversation_summaries` | `conversation-summary.ts` |
| `custom_domains` | `custom-domains.ts` |
| `conversation_views` | `conversation-views.ts` |
| `conversation_view_pins` | `conversation-views.ts` |
| `conversations` | `conversation.ts` |
| `conversation_messages` | `conversation.ts` |
| `conversation_message_translations` | `conversation.ts` |
| `conversation_tags` | `conversation.ts` |
| `conversation_tag_assignments` | `conversation.ts` |
| `conversation_participants` | `conversation.ts` |
| `conversation_message_mentions` | `conversation.ts` |
| `conversation_message_reactions` | `conversation.ts` |
| `conversation_message_flags` | `conversation.ts` |
| `content_translations` | `content-translations.ts` |
| `email_log` | `email-log.ts` |
| `email_ses_tenants` | `email-ses-tenant.ts` |
| `events` | `events.ts` |
| `export_runs` | `export-runs.ts` |
| `feedback_signals` | `feedback-signals.ts` |
| `post_external_links` | `external-links.ts` |
| `ticket_external_links` | `external-links.ts` |
| `files` | `files.ts` |
| `hook_deliveries` | `hook-deliveries.ts` |
| `import_runs` | `import-runs.ts` |
| `integration_deliveries` | `integration-deliveries.ts` |
| `integration_sync_operations` | `integration-sync.ts` |
| `integration_sync_attempts` | `integration-sync.ts` |
| `integration_sync_actions` | `integration-sync.ts` |
| `integration_sync_start` | `integration-sync.ts` |
| `integrations` | `integrations.ts` |
| `integration_platform_credentials` | `integrations.ts` |
| `integration_event_mappings` | `integrations.ts` |
| `job_queue` | `job-queue.ts` |
| `kb_categories` | `kb.ts` |
| `kb_articles` | `kb.ts` |
| `kb_article_feedback` | `kb.ts` |
| `hc_redirect_rules` | `kb.ts` |
| `kb_search_queries` | `kb.ts` |
| `kb_article_translations` | `kb.ts` |
| `kb_category_translations` | `kb.ts` |
| `kv_store` | `kv.ts` |
| `rate_bucket` | `kv.ts` |
| `kv_set_member` | `kv.ts` |
| `presence_stream` | `kv.ts` |
| `realtime_overflow` | `kv.ts` |
| `workspace_experiments` | `labs.ts` |
| `macros` | `macros.ts` |
| `reply_follow_ups` | `reply-follow-ups.ts` |
| `pending_reply_actions` | `reply-follow-ups.ts` |
| `post_merge_suggestions` | `merge-suggestions.ts` |
| `post_subscriptions` | `notifications.ts` |
| `notification_preferences` | `notifications.ts` |
| `unsubscribe_tokens` | `notifications.ts` |
| `in_app_notifications` | `notifications.ts` |
| `office_hours_schedules` | `office-hours.ts` |
| `onboarding_emails` | `onboarding-emails.ts` |
| `post_mentions` | `post-mentions.ts` |
| `post_views` | `post-views.ts` |
| `posts` | `posts.ts` |
| `post_tag_assignments` | `posts.ts` |
| `post_votes` | `posts.ts` |
| `post_comments` | `posts.ts` |
| `post_comment_reactions` | `posts.ts` |
| `post_edit_history` | `posts.ts` |
| `post_comment_edit_history` | `posts.ts` |
| `post_notes` | `posts.ts` |
| `push_devices` | `push-devices.ts` |
| `roles` | `rbac.ts` |
| `permissions` | `rbac.ts` |
| `role_permissions` | `rbac.ts` |
| `principal_role_assignments` | `rbac.ts` |
| `segments` | `segments.ts` |
| `user_segments` | `segments.ts` |
| `post_sentiment` | `sentiment.ts` |
| `sla_policies` | `sla.ts` |
| `sla_events` | `sla.ts` |
| `slack_user_links` | `slack.ts` |
| `slack_thread_sessions` | `slack.ts` |
| `status_component_groups` | `status.ts` |
| `status_components` | `status.ts` |
| `status_component_events` | `status.ts` |
| `status_incidents` | `status.ts` |
| `status_incident_templates` | `status.ts` |
| `status_incident_updates` | `status.ts` |
| `status_incident_components` | `status.ts` |
| `status_subscriptions` | `status.ts` |
| `post_statuses` | `statuses.ts` |
| `surveys` | `surveys.ts` |
| `survey_responses` | `surveys.ts` |
| `teams` | `teams.ts` |
| `team_members` | `teams.ts` |
| `ticket_activity` | `ticket-activity.ts` |
| `ticket_subscriptions` | `ticket-subscriptions.ts` |
| `ticket_summaries` | `ticket-summary.ts` |
| `ticket_types` | `ticket-types.ts` |
| `ticket_statuses` | `tickets.ts` |
| `tickets` | `tickets.ts` |
| `ticket_conversations` | `tickets.ts` |
| `ticket_links` | `tickets.ts` |
| `user_attribute_definitions` | `user-attributes.ts` |
| `user_tags` | `user-tags.ts` |
| `user_tag_assignments` | `user-tags.ts` |
| `page_views` | `visitor-analytics.ts` |
| `visitor_devices` | `visitor-analytics.ts` |
| `visitor_stats_daily` | `visitor-analytics.ts` |
| `visitor_top_stats` | `visitor-analytics.ts` |
| `webhooks` | `webhooks.ts` |
| `webhook_deliveries` | `webhooks.ts` |
| `workflows` | `workflows.ts` |
| `workflow_runs` | `workflows.ts` |
| `workflow_run_events` | `workflows.ts` |
| `workflow_versions` | `workflows.ts` |
| `workspace_assistant_threads` | `workspace-assistant.ts` |
| `agent_decline_topics` | `agent-guardrails.ts` |
| `ai_eval_runs` | `agent-guardrails.ts` |
| `assistant_draft_replies` | `agent-guardrails.ts` |
| `github_agent_intake_configs` | `agent-intake.ts` |
| `github_agent_intake_runs` | `agent-intake.ts` |
| `brands` | `brands.ts` |
| `email_templates` | `brands.ts` |
| `changelog_scope_reads` | `changelog-engagement.ts` |
| `contact_identities` | `contact-identities.ts` |
| `contact_merges` | `contact-identities.ts` |
| `conversation_followers` | `conversation.ts` |
| `request_access_links` | `conversation.ts` |
| `export_schedules` | `export-runs.ts` |
| `item_shares` | `item-shares.ts` |
| `kb_article_links` | `kb.ts` |
| `kb_search_synonyms` | `kb.ts` |
| `portal_invites` | `portal-invites.ts` |
| `post_updates` | `post-updates.ts` |
| `privacy_requests` | `privacy.ts` |
| `retention_policies` | `privacy.ts` |
| `support_daily_stats` | `privacy.ts` |
| `verified_releases` | `releases.ts` |
| `ticket_posts` | `releases.ts` |
| `release_notifications` | `releases.ts` |
| `spam_blocks` | `spam-blocks.ts` |
| `support_merge_records` | `support-merges.ts` |


## AI provider

The assistant and the AI features call an OpenAI-compatible API through the AI SDK (`ai` and
`@ai-sdk/openai-compatible`); `src/quills/assistant/ai/README.md` describes the layer. Set these
server variables in the root `.env`:

| Variable | Use |
|---|---|
| `QUILLS_AI_BASE_URL` | API root that serves `/chat/completions` and `/embeddings`, for example `https://api.openai.com/v1` or a local server. Required. |
| `QUILLS_AI_MODEL` | Chat model name. Required. It is the default for both model roles. |
| `QUILLS_AI_MODEL_FAST` | Chat model for the `fast` role (classify, extract, judge). Optional: without it, `QUILLS_AI_MODEL`. |
| `QUILLS_AI_MODEL_DEEP` | Chat model for the `deep` role (answers and writing). Optional: without it, `QUILLS_AI_MODEL`. |
| `QUILLS_AI_PRICES` | JSON prices in US dollars per million tokens, for example `{"google/gemini-2.5-flash-lite": {"input": 0.1, "output": 0.4}}`. Optional: each usage row then gets `cost_usd`; a model without a price gets none. |
| `QUILLS_AI_API_KEY` | Sent as `Authorization: Bearer`. Leave it empty for a local server that needs no key. |
| `QUILLS_AI_EMBEDDING_MODEL` | Embedding model. It must return 1536 dimensions (the `vector(1536)` columns). Optional: without it, similar posts, duplicate checks and semantic search stay off. |
| `QUILLS_AI_MONTHLY_TOKEN_LIMIT` | Tokens that each workspace may use in a UTC calendar month, counted from `ai_usage_log`. Optional: without it there is no limit. Before each provider call, the customer AI routes (post draft, translation) reserve the most the call can cost (its prompt's UTF-8 bytes plus its output limit) under a workspace lock, and return 409 when that would pass the limit; the customer keeps the manual path. So parallel calls cannot pass the limit together. The handler replaces the reservation with the real usage; a failed call's reservation stops counting after 5 minutes. |

Without `QUILLS_AI_BASE_URL` and `QUILLS_AI_MODEL`, every AI route returns 409
("AI is not configured") and the rest of Quills works as before. Background AI work then
finishes with no work. Provider calls run outside every database transaction and time out
after 60 seconds. A failure returns a fixed message; the provider's text and the key never
reach a response, a log row or a run. Each call writes one `ai_usage_log` row in its
workspace. The duplicate check and the tag backfill also send up to 3,000 characters of earlier,
teammate-decided posts from the same workspace with each call (examples; see `ROUTES.md`). They
read them live, so a deleted post is never sent. Teach the AI sends up to 8,000 characters of a closed conversation's
customer and teammate replies, with emails, links and phone numbers removed, once per conversation
(see `ROUTES.md`). The `quills.ai` queue (migration `0017_assistant_queue`) runs the background work;
`apps/api/src/quills/assistant/ROUTES.md` lists the routes and the work for each event.
For development, OpenRouter serves both a chat model and the 1536-dimension
`openai/text-embedding-3-small` at one base URL. `src/quills/ai-eval/README.md` measures every AI
feature against a real model and finds the cheapest chat model that passes.
