import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { updateAssistantDeclineTopic } from "./update-assistant-decline-topic";
import { updateAssistantDeclineTopicFixture } from "./update-assistant-decline-topic.fixture";
describe("updateAssistantDeclineTopic", () => {
  describeOperationContract({
    operationId: "updateQuillsAssistantDeclineTopic",
    operation: updateAssistantDeclineTopic,
    request: {
      param: { workspaceId: "workspace_test_1", topicId: "topic-id_test_1" },
      json: {},
    },
    response: updateAssistantDeclineTopicFixture.ok(),
    method: "patch",
    path: "/api/quills/workspace_test_1/assistant/decline-topics/topic-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
