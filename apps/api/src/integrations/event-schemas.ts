import { z } from "../openapi";

const integrationEvents = z.object({
  taskCreated: z.boolean().openapi({
    description:
      "Whether a notice is sent when a task is created in the project. Defaults to `true`.",
    example: true,
  }),
  taskStatusChanged: z.boolean().openapi({
    description:
      "Whether a notice is sent when a task's status (its column) changes. Defaults to `true`.",
    example: true,
  }),
  taskPriorityChanged: z.boolean().openapi({
    description:
      "Whether a notice is sent when a task's priority changes. Defaults to `false`.",
    example: false,
  }),
  taskTitleChanged: z.boolean().openapi({
    description:
      "Whether a notice is sent when a task's title changes. Defaults to `false`.",
    example: false,
  }),
  taskDescriptionChanged: z.boolean().openapi({
    description:
      "Whether a notice is sent when a task's description changes. Defaults to `false`.",
    example: false,
  }),
  taskCommentCreated: z.boolean().openapi({
    description:
      "Whether a notice is sent when a comment is added to a task. Defaults to `true`.",
    example: true,
  }),
});

const genericWebhookOnlyEvents = {
  taskDeleted: z.boolean().openapi({
    description:
      "Whether a `task.deleted` event is delivered when a task is deleted. Defaults to `false`.",
    example: false,
  }),
  taskMoved: z.boolean().openapi({
    description:
      "Whether a `task.moved` event is delivered when a task is moved to another project. Defaults to `false`.",
    example: false,
  }),
  taskDueDateChanged: z.boolean().openapi({
    description:
      "Whether a `task.due_date_changed` event is delivered when a task's due date is set, changed or cleared. Defaults to `false`.",
    example: false,
  }),
  taskAssigneeChanged: z.boolean().openapi({
    description:
      "Whether a `task.assignee_changed` event is delivered when a task is assigned to someone. Defaults to `false`.",
    example: false,
  }),
  taskUnassigned: z.boolean().openapi({
    description:
      "Whether a `task.unassigned` event is delivered when a task's assignee is removed. Defaults to `false`.",
    example: false,
  }),
  dueDateReminder: z.boolean().openapi({
    description:
      "Whether a `task.due_date_reminder` event is delivered `dueDateReminderLeadTimeMinutes` before a task's due date. Tasks in a final column and archived tasks are skipped, and each task is reminded once per integration. Defaults to `false`.",
    example: false,
  }),
};

export const integrationEventToggles = integrationEvents.partial();
export const genericWebhookEventToggles = integrationEvents
  .extend(genericWebhookOnlyEvents)
  .partial();

export const integrationEventsSchema = integrationEvents.openapi(
  "IntegrationEvents",
  {
    description:
      "Task events the integration posts to its channel. Every key is present; a key that was never set shows its default.",
  },
);
export const genericWebhookEventsSchema = integrationEventsSchema
  .extend(genericWebhookOnlyEvents)
  .openapi("GenericWebhookEvents", {
    description:
      "Task events the webhook delivers. Every key is present; a key that was never set shows its default. The six shared keys deliver `task.created`, `task.status_changed`, `task.priority_changed`, `task.title_changed`, `task.description_changed` and `task.comment_created` events.",
  });
