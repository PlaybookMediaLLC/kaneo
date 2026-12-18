import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { createAssistantDeclineTopic } from "./create-assistant-decline-topic";
import { createAssistantDeclineTopicFixture } from "./create-assistant-decline-topic.fixture";
describe("createAssistantDeclineTopic", () => {
  describeOperationContract({
    operationId: "createQuillsAssistantDeclineTopic",
    operation: createAssistantDeclineTopic,
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { slug: "value", label: "value", policy: "quote_only" },
    },
    response: createAssistantDeclineTopicFixture.ok(),
    method: "post",
    path: "/api/quills/workspace_test_1/assistant/decline-topics",
    statuses: [401, 403, 409, 429],
  });
});
