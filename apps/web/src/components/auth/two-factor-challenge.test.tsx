import {
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, it, expect, vi } from "vite-plus/test";
import { TwoFactorChallenge } from "./two-factor-challenge";
const api = vi.hoisted(() => ({
  verifyTotp: vi.fn(),
  verifyBackupCode: vi.fn(),
}));
vi.mock("@/hooks/queries/config/use-get-config", () => ({
  default: () => ({ data: null }),
}));
vi.mock("@/lib/auth-client", () => ({ authClient: { twoFactor: api } }));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
describe("Authenticator challenge", () => {
  it("submits only a complete code, then lets the user retry with a backup code", async () => {
    api.verifyTotp.mockResolvedValue({ error: { code: "INVALID_CODE" } });
    api.verifyBackupCode.mockResolvedValue({
      error: { code: "INVALID_BACKUP_CODE" },
    });
    render(<TwoFactorChallenge destination="/dashboard" />);
    const field = screen.getByRole("textbox");
    fireEvent.change(field, { target: { value: "12345" } });
    expect(api.verifyTotp).not.toHaveBeenCalled();
    fireEvent.change(field, { target: { value: "123456" } });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "auth:factor.failed",
    );
    expect(api.verifyTotp).toHaveBeenCalledWith({ code: "123456" });
    fireEvent.click(screen.getByText("auth:factor.useRecovery"));
    expect(field).toHaveValue("");
    fireEvent.change(field, { target: { value: "abcdef-ghijk" } });
    fireEvent.click(screen.getByText("auth:factor.verify"));
    await waitFor(() =>
      expect(api.verifyBackupCode).toHaveBeenCalledWith({
        code: "abcdef-ghijk",
      }),
    );
    expect(await screen.findByRole("alert")).toBeTruthy();
  });
});
