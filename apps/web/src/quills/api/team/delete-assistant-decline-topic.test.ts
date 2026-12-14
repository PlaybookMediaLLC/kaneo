import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { deleteAssistantDeclineTopic } from "./delete-assistant-decline-topic";
import { deleteAssistantDeclineTopicFixture } from "./delete-assistant-decline-topic.fixture";
describe("deleteAssistantDeclineTopic", () => {
  describeOperationContract({
    operationId: "deleteQuillsAssistantDeclineTopic",
    operation: deleteAssistantDeclineTopic,
    request: {
      param: { workspaceId: "workspace_test_1", topicId: "topic-id_test_1" },
    },
    response: deleteAssistantDeclineTopicFixture.ok(),
    method: "delete",
    path: "/api/quills/workspace_test_1/assistant/decline-topics/topic-id_test_1",
    statuses: [401, 403, 404, 429],
  });
});
