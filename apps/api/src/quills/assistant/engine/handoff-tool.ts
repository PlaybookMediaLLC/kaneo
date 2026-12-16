import { z } from "zod";
import { ASSISTANT_MODEL_HANDOFF_REASONS } from "../../../database/quills/schema/assistant";
import type { LoopTool } from "../ai/agent";

const handoff = z.strictObject({
  reason: z.enum(ASSISTANT_MODEL_HANDOFF_REASONS),
});

/** Records intent only. Routing and messaging happen inside the fenced job write. */
export function handoffTool() {
  let reason: z.infer<typeof handoff>["reason"] | undefined;
  const tool: LoopTool = {
    name: "handoff",
    description:
      "Ask a teammate to take over when you cannot confidently answer from public sources.",
    parameters: z.toJSONSchema(handoff),
    run: async (args) => {
      const parsed = handoff.safeParse(args);
      reason ??= parsed.success ? parsed.data.reason : "safety";
      return "Handoff requested.";
    },
  };
  return {
    tool,
    get reason() {
      return reason;
    },
  };
}
