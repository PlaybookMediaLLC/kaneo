# P7b: inbound email and the internal job waker

Both routes mount from `quills/public.ts`, use `defineQuillsRoute` and have a fixture.

## Boundary map

```
Tables and owning schema:  quills: customer_identity, principal, conversations, conversation_messages,
                           kv_store (delivery receipts), events, job_queue, audit_log.
Actor and workspace:       the mail provider signature names no actor; the workspace is the owner of
                           the receiving address. The job waker has no workspace.
Permissions:               Svix signature (EMAIL_INBOUND_SIGNING_SECRET); QUILLS_INTERNAL_TOKEN.
Transactions:              prepare (no reads needed) -> Resend body fetch with no transaction -> one
                           scoped transaction for the customer, conversation, message and event.
External effects:          one GET to the Resend Received Emails API when the event has no body.
```

## Routes

| operationId | Route | Caller | Tables | Event | Tests |
|---|---|---|---|---|---|
| `receiveQuillsInboundEmail` | `POST /quills-public/signed/chat/email/inbound` | signed (Resend, Svix) | `customer_identity`, `principal`, `conversations`, `conversation_messages`, `kv_store` | `conversation.email_received` | contract signed table: bad key, stale timestamp, no headers, changed recipient, workspace B, replay |
| `wakeQuillsJobs` | `POST /quills-public/internal/job-wake` (hidden from OpenAPI) | internal (`Authorization: Bearer $QUILLS_INTERNAL_TOKEN`) | job tables, through the existing loop | none (each job records its own) | contract internal table: unset 404, no or wrong token 401 |
| `receiveQuillsEmailDeliveryEvent` | `POST /quills-public/signed/chat/email/events` | signed (Resend, Svix) | `email_log`, `kv_store` | none (marks the log row) | contract signed table; signed.test.ts: bounce once, unsigned tags 404 |

## Delivery events

- `EMAIL_EVENTS_SIGNING_SECRET`, else `EMAIL_INBOUND_SIGNING_SECRET`, checks the Svix signature; 404 while
  neither is set. The workspace and the `email_log` row come from the mail's own Resend tags
  (`kaneo_workspace`, `kaneo_log`, `kaneo_sig`), which the mail worker writes and signs with an HMAC at
  send time (`framework/signed.ts#mailTags`). Another sender on the same Resend account cannot name a
  workspace. Mail without valid tags answers 404.
- `email.bounced` and `email.complained` mark the row `bounced` or `complaint`; other types are acknowledged.
  SES and SMTP sends carry no tags, so their events are not received.

## Reply routing

- Reply-To of a support reply: `<workspace slug>+c<conversation ID suffix><12-character HMAC tag>@<domain>`
  (`framework/signed.ts#replyAddress`, key derived from `EMAIL_INBOUND_SIGNING_SECRET`). The slug routes
  the mail: workspace IDs are 32 mixed-case characters, too long for a local part and lost to lower-casing.
  The tag binds the workspace ID and the conversation. A slug that is not lower-case or is longer than 24
  characters (a local part past 64) gets no Reply-To; such mail threads only by Message-ID, which Resend
  and SES replace. A renamed slug stops routing old reply addresses, as it does for `<slug>@domain`.
- Routing order: a verified reply address of an email conversation; then In-Reply-To and References that
  name an earlier inbound mail or our own Message-ID (`<{messageId}@{inbound domain}>`). The sender must
  still be the conversation's visitor (`from_mismatch` otherwise). A forged tag routes like any new mail.

## Inbound email

- Provider: Resend inbound (`packages/email/src/quills/provider.ts`, `EMAIL_INBOUND_PROVIDER=resend`).
  The Svix signature is `base64(HMAC-SHA256(key, "<webhook-id>.<webhook-timestamp>.<raw body>"))`
  with a five-minute window; the signed `webhook-id` is the delivery ID.
- Routing: the first `to` address on `EMAIL_INBOUND_DOMAIN`, `<label>@domain` or `<label>+tag@domain`,
  names the workspace by ID or slug. A workspace that does not exist, is archived or never used Quills
  answers 404. Custom addresses on sending domains are not routed: P5b records those domains as
  `pending` and never verifies them, so their ownership is unproven.
- Email security: with `EMAIL_INBOUND_AUTHSERV_ID` set to the receiving server's authserv-id (the
  first word of its `Authentication-Results` header), the message stores that header's SPF, DKIM and
  DMARC results as `pass`, `fail` or `none` (`inbound/email-auth.ts`). Only the first header with that
  ID counts, because a sender can add its own, and only when the event sends its headers as a list:
  a map keeps one copy of a repeated header, maybe the sender's. Quoted values never add results.
  Without the variable nothing is stored. Check one real inbound mail's headers before you set it.
- The body: the event's `text`, or Resend's Received Emails API with `EMAIL_RESEND_API_KEY` when the
  event has none. A missing mail there is an empty mail; another failure answers 500 and Resend
  redelivers (the receipt is not written).
- Threading: `In-Reply-To` or `References` that name an earlier inbound message of an email
  conversation append to it, when the sender is that conversation's visitor (`from_mismatch` otherwise).
  Other mail opens an email conversation. The sender's customer profile is found by email or created
  unverified: a From address is not proof of identity.
- A known Message-ID (`conversation_messages_email_message_id_idx`) or a known delivery is a no-op.
  Two copies of a new mail that arrive at once: the later one answers 409 and rolls back, so no empty
  conversation stays; the provider retries and finds the mail.
  A blocked sender, an empty body and other event types are acknowledged and dropped.
- Append uses `support/conversation-model.ts#preview` and `support/conversation-ops.ts#reopened`.

## Job wake

One bounded pass of `runQuillsJobs` (at most 100 runnable workspaces and a 10-second budget), the same
pass the scheduler runs every ten seconds. It takes no input: no workspace or job ID from the caller
reaches the trusted job path. It answers `{ degraded }`.

## Deferred or not implemented

| Source rows | Reason |
|---|---|
| SES SNS delivery events | Only Resend (Svix) events are received; see "Delivery events". |
| Cloudflare raw-MIME inbound bridge | A second transport with its own credential and a MIME parser; Resend covers inbound. |
| Plus-address ticket routing (`+t`) | Conversation reply addresses are built ("Reply routing"); ticket replies by email are not. |
| Cold-inbound rate limit, spam filter, DMARC and ARC checks, auto-reply detection, attachments, quoted-reply stripping, the email log row | Large source modules that this slice does not port; the conversation records the mail as received. |
| Ticket replies by email | Need signed ticket reply addresses. |
| Job wake `workspaceKey`, `jobIds`, `abort` | The source wakes a fleet worker for one workspace; Kaneo runs one shared loop. |

## Opening email acknowledgement

Only an opening human email can schedule an acknowledgement. Both signed inbound mail and mailbox sync record the opening signal. Missing signals, automated replies, forwarded copies and subsequent replies are ineligible. The support mail worker rechecks the workspace policy, opening time, address cooldown and staff replies at delivery. The legacy repeat cap remains readable but cannot trigger a second send. A confirmed send records an internal timeline notice. An ambiguous provider timeout retains the address reservation and prevents a retry of that conversation.
