import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { quillsOperationKey } from "../../api/keys";
import { createSendingDomainFixture } from "../../api/team/create-sending-domain.fixture";
import { useCreateSendingDomain } from "./use-create-sending-domain";
describe("useCreateSendingDomain", () => {
  describeHookContract({
    kind: "mutation",
    hook: useCreateSendingDomain,
    operationId: "createQuillsSendingDomain",
    request: {
      param: { workspaceId: "workspace_test_1" },
      json: { domain: "value" },
    },
    response: createSendingDomainFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: true,
    invalidates: [
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getEmailChannelConfig",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "listSendingDomains",
      ),
      quillsOperationKey(
        "workspace_test_1",
        { kind: "anonymous" },
        "team",
        "getSetupState",
      ),
    ],
  });
});
