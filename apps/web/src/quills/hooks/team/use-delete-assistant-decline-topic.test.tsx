import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { deleteAssistantDeclineTopicFixture } from "../../api/team/delete-assistant-decline-topic.fixture";
import { useDeleteAssistantDeclineTopic } from "./use-delete-assistant-decline-topic";
describe("useDeleteAssistantDeclineTopic", () => {
  describeHookContract({
    kind: "mutation",
    hook: useDeleteAssistantDeclineTopic,
    operationId: "deleteQuillsAssistantDeclineTopic",
    request: {
      param: { workspaceId: "workspace_test_1", topicId: "topic-id_test_1" },
    },
    response: deleteAssistantDeclineTopicFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listAssistantDeclineTopics",
      ),
    ],
  });
});
