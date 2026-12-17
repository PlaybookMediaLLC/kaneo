import { expect, it, vi } from "vite-plus/test";
import { generateId } from "@kaneo/ids";
import { recordAckDecision, skipAck } from "./ack-decision";
import { emitOtelLog } from "../../../otel";
import type { DeliveryEvent } from "../fanout";
const add = vi.hoisted(() => vi.fn());
vi.mock("../../../otel", () => ({ emitOtelLog: vi.fn() }));
vi.mock("@opentelemetry/api", () => ({
  metrics: { getMeter: () => ({ createCounter: () => ({ add }) }) },
}));

it("uses bounded metric labels and never copies email addresses or untrusted payloads to telemetry", () => {
  const id = generateId("conversation");
  const event: DeliveryEvent = {
    type: "conversation.email_received",
    actorType: "system",
    entityType: "conversation_message",
    entityId: generateId("conversation_msg"),
    workspaceId: "ws1",
    actorId: null,
    context: {},
    eventId: generateId("evt"),
    occurredAt: new Date(),
    payload: { conversationId: "drop@example.test", subject: "private" },
  };
  expect(skipAck(event, "automated")).toBeUndefined();
  expect(emitOtelLog).toHaveBeenCalledWith("info", "quills.auto_ack.decision", {
    workspace_id: "ws1",
    conversation_id: undefined,
    decision: "skipped",
    reason: "automated",
  });
  expect(add).toHaveBeenCalledWith(1, {
    decision: "skipped",
    reason: "automated",
  });
  recordAckDecision("ws1", id, "sent");
  expect(emitOtelLog).toHaveBeenCalledWith("info", "quills.auto_ack.decision", {
    workspace_id: "ws1",
    conversation_id: id,
    decision: "sent",
    reason: "sent",
  });
  expect(add).toHaveBeenCalledWith(1, { decision: "sent", reason: "sent" });
  expect(JSON.stringify(vi.mocked(emitOtelLog).mock.calls)).not.toContain(
    "private",
  );
  expect(JSON.stringify(vi.mocked(emitOtelLog).mock.calls)).not.toContain(
    "@example.test",
  );
});
