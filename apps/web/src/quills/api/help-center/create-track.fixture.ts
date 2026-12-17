import type { CreateTrackResponse } from "./create-track";
export const createTrackFixture = {
  ok: (overrides: Partial<CreateTrackResponse> = {}) =>
    ({ ...{}, ...overrides }) satisfies CreateTrackResponse,
  problem: (status: 404 | 413 | 429) => ({
    status,
    body: { message: "Request could not be completed" },
  }),
};
