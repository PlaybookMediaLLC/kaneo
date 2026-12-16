# Albus Overview implementation plan

The teammate landing page at `/feedback/$workspaceId` should answer who is waiting, which requests need a decision and what can ship next. Keep the public portal and Kaneo project dashboard separate.

## 1. Put work in the first viewport

Match the Kaneo workspace home layout inside the two Settings rails. Center the page in a 64 rem container, with a date, local time-of-day greeting, compact actions and a seven-day strip. On wide screens, leave 2.5 rem between the main list and a 20 rem Activity column. Use a single stack in a narrow content pane. Keep the first actionable row visible at 1280 × 720 with both rails open.

The strip groups the existing bounded lists by the viewer’s local calendar day. Use the actual start of a wait, request creation, most recent edit to a shipped request or scheduled publication. Show the week ending today unless a scheduled publication in the next three days needs room. Expand a busy day in place. No task deadlines are inferred.

| Main column | Side column |
| --- | --- |
| Up next, with counts and direct actions | Personal notifications or the current queue when the inbox is empty |
| Board cards with shares of the post count across the loaded boards | Workspace health |
| Waiting customers, preview, owner and elapsed time | Setup progress and next action |
| New feedback, sortable with selectable columns | Trending requests and seven-day vote changes |
| Ready to announce, with request selection and drafting | |

Use the home page’s section headers, thin dividers, neutral theme tokens, visible keyboard focus and restrained motion. A thread preview can include a teammate or automated reply. Label the wait and its start date without attributing the preview to the customer.

Show one setup recommendation and its benefit. Derive progress from applicable configuration steps. Move command search into the toolbar, keep completed steps behind disclosure, remember collapse and dismissal per viewer, and minimize by default for active teams. Preserve access to the separate founder setup flow.

## 2. Make the work actionable

Use the actual open queue for waiting customers, including the oldest wait. Open conversations, default-status requests, pending duplicate matches and unannounced completed requests must each link to a matching view. The Triage ranking covers multiple statuses. Use the default status ID to review new requests. Keep pending feedback signals distinct from automated actions. Show measured context only when available. Never infer a seven-day total from the top three trending results, estimate historical changes from current counts or render a failed query as zero.

Reuse the inbox, request detail, notification and changelog workflows. Let teammates draft from selected changes without publishing. Match Create options and row actions to enabled modules and available permissions. Use scoped loading, retry and empty states. Refresh through the existing query and WebSocket paths without remounting the dashboard.

Keep the same two rails as Settings. The first switches between Conversations, Requests, Workspace and Settings. The second shows a searchable list for the selected section, with collapsible Workspace groups for Home, Product feedback, Product planning, Self-service, Automation, Analytics and Administration. Keep favorites, workspace switching, settings, mobile navigation and deep links. Distinguish public status from incident management. Preserve destinations that have no exact counterpart in the proposed taxonomy.

## 3. Personalize and refine

Open request previews in a sheet with keyboard navigation, Escape and focus restoration. Offer role presets, section visibility, order and width, and a reset. Use known capabilities for defaults and let people choose a work focus without granting new privileges. Store only presentation preferences keyed by user and workspace. Preserve scroll and sort across navigation. Limit undo to operations with a safe inverse.

## Data and permission boundary

Kaneo owns authenticated identity, workspace membership, permissions and project visibility in public. Quills owns conversations, principal, boards, board_projects, posts, post_statuses, post_votes, merge_suggestions, changelog_entries, changelog_entry_posts, help center, status, notifications and setup. Use the typed teammate client. If a read projection needs enrichment, extend the bounded reporting handler through defineQuillsRoute, workspace:read and quills:read, API-key scope and the scoped transaction with forced RLS. Resolve the actor from the session and persisted board links through the canonical visibility helper. Exclude test, merged, deleted and unauthorized records before counting. No new schema, role, cross-schema write or external delivery is planned. Keep privileged data out of preferences. Use existing create, update and manage_settings handlers with their authorization and transactional audit/outbox. Respect view_revenue for any revenue data.

## Verification and release

The clean checkout reports tier 3. Recompute after edits. Focus on GP-03, GP-07, GP-10, GP-11 and GP-12, especially INV-01, 02, 07, 09, 10, 12, 13, 14, 15 and 17. Existing worker lease and WebSocket revocation specs remain authoritative. No new state machine or route family is planned.

Test exact filtered destinations, empty and error states, permission loss, disabled modules, user and workspace isolation, persistence and keyboard behavior. Exercise wide, laptop and phone layouts, light and dark themes, real seeded navigation, and live updates. For API changes test denied and private-board reads, bounded aggregates and OpenAPI on disposable PostgreSQL. Run the repository verification gates, independent engineering and accessibility reviews, then record and inspect the narrated walkthrough. Keep local proof distinct from commit-bound PR evidence.
