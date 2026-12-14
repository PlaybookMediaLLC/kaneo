import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { createAssistantDeclineTopicFixture } from "../../api/team/create-assistant-decline-topic.fixture";
import { useCreateAssistantDeclineTopic } from "./use-create-assistant-decline-topic";
describe("useCreateAssistantDeclineTopic", () => {
  describeHookContract({
    kind: "mutation",
    hook: useCreateAssistantDeclineTopic,
    operationId: "createQuillsAssistantDeclineTopic",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { slug: "value", label: "value", policy: "quote_only" },
    },
    response: createAssistantDeclineTopicFixture.ok(),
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
