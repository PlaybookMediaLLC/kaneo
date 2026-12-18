import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { HttpError } from "../ui/upstream";
import { readProductMemory, recordProductPath } from "./product-memory";
import { resolveDashboardLanding } from "./resolve-dashboard-landing";

const capabilitiesMock = vi.hoisted(() => vi.fn());
vi.mock("@/fetchers/workspace/get-my-capabilities", () => ({
  default: capabilitiesMock,
}));

describe("resolveDashboardLanding", () => {
  beforeEach(() => {
    window.localStorage.clear();
    capabilitiesMock.mockReset();
  });

  it("returns null without calling capabilities when the user was not in Feedback", async () => {
    expect(await resolveDashboardLanding("user_1", "ws_1")).toBeNull();
    expect(capabilitiesMock).not.toHaveBeenCalled();

    recordProductPath(
      "user_1",
      "ws_1",
      "projects",
      "/dashboard/workspace/ws_1/inbox",
    );
    expect(await resolveDashboardLanding("user_1", "ws_1")).toBeNull();
    expect(capabilitiesMock).not.toHaveBeenCalled();
  });

  it("returns the remembered Feedback route when readQuills is granted", async () => {
    recordProductPath(
      "user_1",
      "ws_1",
      "feedback",
      "/feedback/ws_1/posts?statusId=status_1",
    );
    capabilitiesMock.mockResolvedValue({ readQuills: true });

    expect(await resolveDashboardLanding("user_1", "ws_1")).toEqual({
      to: "/feedback/ws_1/posts",
      search: { statusId: "status_1" },
    });
    expect(capabilitiesMock).toHaveBeenCalledWith("ws_1");
  });

  it("fails closed to null and resets active product when readQuills is revoked", async () => {
    recordProductPath(
      "user_1",
      "ws_1",
      "feedback",
      "/feedback/ws_1/conversations/queue",
    );
    capabilitiesMock.mockResolvedValue({ readQuills: false });

    expect(await resolveDashboardLanding("user_1", "ws_1")).toBeNull();
    expect(readProductMemory("user_1", "ws_1")?.active).toBe("projects");
  });

  it("fails closed to null when the capability check fails with a non-401 error", async () => {
    recordProductPath(
      "user_1",
      "ws_1",
      "feedback",
      "/feedback/ws_1/conversations/queue",
    );
    capabilitiesMock.mockRejectedValue(new Error("network"));

    expect(await resolveDashboardLanding("user_1", "ws_1")).toBeNull();
  });

  it("propagates 401 unauthorized errors so dashboard redirects to sign-in", async () => {
    recordProductPath(
      "user_1",
      "ws_1",
      "feedback",
      "/feedback/ws_1/conversations/queue",
    );
    capabilitiesMock.mockRejectedValue(new HttpError(401, "Unauthorized"));

    await expect(resolveDashboardLanding("user_1", "ws_1")).rejects.toThrow(
      "Unauthorized",
    );
  });
});
