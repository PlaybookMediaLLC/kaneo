import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { updateAssistantDeclineTopicFixture } from "../../api/team/update-assistant-decline-topic.fixture";
import { useUpdateAssistantDeclineTopic } from "./use-update-assistant-decline-topic";
describe("useUpdateAssistantDeclineTopic", () => {
  describeHookContract({
    kind: "mutation",
    hook: useUpdateAssistantDeclineTopic,
    operationId: "updateQuillsAssistantDeclineTopic",
    request: {
      param: { workspaceId: "workspace_test_1", topicId: "topic-id_test_1" },
      json: {},
    },
    response: updateAssistantDeclineTopicFixture.ok(),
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
