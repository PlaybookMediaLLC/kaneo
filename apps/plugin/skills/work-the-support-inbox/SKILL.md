---
name: work-the-support-inbox
description: Go through customer support conversations waiting on the team in Albus, summarize them, and reply, leave an internal note, assign, prioritize, snooze, or resolve. Use when asked who is waiting on support, to catch up on the inbox, to answer a customer, or to turn a repeated answer into a help article.
---

# Work the support inbox

Albus keeps customer conversations from the in-app widget, portal, email, and GitHub in one shared support inbox. This skill walks through the threads waiting on your team and acts on them with the Albus MCP tools.

What the person asks for always comes first. If they ask for a summary only, do not send a reply, change status, or reassign anything.

## 1. Confirm the workspace and who you are acting as

Every Albus MCP call runs under the signed-in user's account and workspace permissions.

1. Call `list_workspaces` to see which workspaces the user can access. If more than one workspace comes back and the user did not specify one, ask which workspace to work in — do not guess.
2. Call `quills_get_context` with the chosen `workspaceId` to confirm the workspace name, slug, and your own teammate `actor.principalId`.
3. If you will assign conversations to teammates or mention teammates in internal notes, call `quills_list_teammates` to get current teammates' `principalId` values.

## 2. List conversations waiting on the team

Call `quills_list_conversations` with:
- `workspaceId`: the chosen workspace ID
- `status`: `"open"`
- `waitingOnly`: `true`
- `sort`: `"waiting"` (longest-waiting customer first)

Note: conversations with `assistantStatus` set to `"active"` may still be handled by the AI customer agent; flag those clearly if present. If the list is empty, tell the user plainly that no open conversations are waiting on the team.

## 3. Read the full thread and customer context before answering

For each conversation you will summarize or act on:

1. Call `quills_list_conversation_messages` with `includeInternal: true` so you read both customer-visible messages and internal teammate notes/handoffs. Page older messages with `before` if `hasMore` is `true`.
2. Call `quills_get_conversation` if you need tags, custom attributes, priority, or the stored AI summary.
3. To understand who the customer is, call `quills_get_user` with the conversation's `visitorPrincipalId`, and if they belong to a company (`companyId`), call `quills_get_company` for their company plan and context.

Read the entire thread, including internal notes from teammates, before drafting anything.

## 4. Check the help center before drafting product answers

Before answering a question about how the product works:

1. Call `quills_list_help_articles` with `search` set to key terms from the customer's question.
2. For relevant matches, call `quills_get_help_article` to read the full Markdown content.
3. Base the reply on published articles (`status: "published"`). Do not link or quote unpublished drafts (`status: "draft"`) or internal-only notes directly to a customer.

## 5. Draft and confirm before writing

Show the user the proposed reply draft and any status, priority, or assignment changes, and **wait for explicit confirmation** before calling write tools. Public replies are visible to the customer immediately (and emailed on email conversations) and cannot be unsent once delivered.

Available write tools:
- `quills_reply_conversation` — sends a public reply as yourself. Replying to a closed conversation reopens it.
- `quills_add_conversation_note` — adds an internal team-only note that the customer never sees (supports `mentionPrincipalIds`).
- `quills_assign_conversation` — assigns to `"me"`, a teammate `principalId`, or `null` to unassign.
- `quills_set_conversation_priority` — sets priority (`none`, `low`, `medium`, `high`, `urgent`).
- `quills_set_conversation_status` — sets status (`open`, `snoozed`, `closed`).
- `quills_end_conversation` — closes a conversation with a structured `reason` (`resolved`, `tracked_as_feedback`, `duplicate`, `no_response`, `spam`, `other`) and optional `note`.

Write replies in the same language and tone the team already uses in the thread: concise, accurate, and specific to what the customer asked. Never promise ship dates, refunds, billing credits, or unconfirmed features.

## 6. Turn a repeated answer into a draft help article

When the same question comes up repeatedly and `quills_list_help_articles` finds no existing article:

1. Offer to draft a help article from the answer.
2. Call `quills_list_help_categories` to pick the right category (optional; omitting `categoryId` files under General).
3. Call `quills_create_help_article` with Markdown `content`. New articles are always created as unpublished drafts so a teammate can review them in Albus before publishing with `quills_update_help_article` (`published: true`).

If a conversation reveals a feature request or bug, you can also check for existing requests with `quills_find_similar_feedback` before creating or voting on a post.

## When you are done

Summarize what you did per conversation: replied, added an internal note, assigned, prioritized, snoozed, resolved, or left untouched and why. Call out anything still waiting on a decision from the user.
