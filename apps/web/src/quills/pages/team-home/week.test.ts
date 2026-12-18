import { expect, it } from "vite-plus/test";
import { getSetupStateFixture } from "../../api/team/get-setup-state.fixture";
import { now, entry, sample, message } from "./overview.fixture";
import { overviewWeek } from "./week";

it("uses local day boundaries and reserves space for real scheduled publications", () => {
  const data = {
    ...sample,
    changelog: {
      drafts: [
        {
          id: "draft",
          title: "Winter",
          status: "scheduled" as const,
          publishedAt: new Date(2026, 11, 18, 0, 15).toISOString(),
        },
      ],
    },
  };
  const days = overviewWeek(now, data);
  expect(days).toHaveLength(7);
  expect(days[4]?.today).toBe(true);
  expect(days[4]?.items.map((item) => item.path)).toEqual([
    "/conversations/conv_1",
    "/posts/post_1",
    "/posts/post_2",
  ]);
  expect(days[6]?.items[0]?.path).toBe("/changelog/draft");
  expect(
    overviewWeek(now, data, {
      ...getSetupStateFixture.ok().modules,
      feedback: false,
      supportInbox: false,
      changelog: false,
    }).flatMap((d) => d.items),
  ).toEqual([]);
});
it("drops old updates and conversations with unknown timestamps", () => {
  const data = {
    ...sample,
    support: { waitingCount: 1, waiting: [{ ...message, waitingSince: null }] },
    feedback: {
      ...sample.feedback,
      review: [{ ...entry, at: new Date(2026, 11, 9, 23, 59).toISOString() }],
      announce: [],
    },
  };
  expect(overviewWeek(now, data).flatMap((d) => d.items)).toEqual([]);
});
