import { expect, it } from "vite-plus/test";
import { composerDefaultCc, composerDefaultTo } from "./composer-defaults";

it("builds default To and deduplicated CC lists excluding visitor email", () => {
  expect(composerDefaultTo("ada@acme.test")).toEqual(["ada@acme.test"]);
  expect(composerDefaultTo(null)).toBeUndefined();
  expect(
    composerDefaultCc(
      [
        { emailCc: ["ADA@acme.test", "ops@acme.test", " Ops@acme.test "] },
        { emailCc: ["billing@acme.test"] },
      ],
      "ada@acme.test",
    ),
  ).toEqual(["ops@acme.test", "billing@acme.test"]);
});
