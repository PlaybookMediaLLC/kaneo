import { describe } from "vite-plus/test";
import { describeOperationContract } from "../../test/contracts";
import { createTrack } from "./create-track";
import { createTrackFixture } from "./create-track.fixture";
describe("createTrack", () => {
  describeOperationContract({
    operationId: "createQuillsTrack",
    operation: createTrack,
    request: {
      param: { workspace: "workspace_test_1" },
      json: { url: "value", surface: "portal" },
    },
    response: createTrackFixture.ok(),
    method: "post",
    path: "/api/quills-public/workspace_test_1/track",
    statuses: [404, 413, 429],
  });
});
