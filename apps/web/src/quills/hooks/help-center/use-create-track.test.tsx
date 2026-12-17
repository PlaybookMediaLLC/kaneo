import { describe } from "vite-plus/test";
import { describeHookContract } from "../../test/contracts";
import { createTrackFixture } from "../../api/help-center/create-track.fixture";
import { useCreateTrack } from "./use-create-track";
describe("useCreateTrack", () => {
  describeHookContract({
    kind: "mutation",
    hook: useCreateTrack,
    operationId: "createQuillsTrack",
    request: {
      param: { workspace: "workspace_test_1" },
      json: { url: "value", surface: "portal" },
    },
    response: createTrackFixture.ok(),
    viewer: { kind: "anonymous" },
    takesViewer: false,
    invalidates: [],
  });
});
