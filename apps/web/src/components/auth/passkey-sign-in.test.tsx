import {
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react";
import { afterEach, it, expect, vi } from "vite-plus/test";
import { PasskeySignIn } from "./passkey-sign-in";
import { PasskeyDialog } from "../account/passkeys/passkey-dialog";
const api = vi.hoisted(() => ({
  signIn: { passkey: vi.fn() },
  passkey: { deletePasskey: vi.fn(), addPasskey: vi.fn() },
}));
vi.mock("@/lib/auth-client", () => ({ authClient: api }));
vi.mock("react-i18next", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-i18next")>()),
  useTranslation: () => ({ t: (key: string) => key }),
}));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
it("routes a challenged sign-in to the code screen and only navigates after success", async () => {
  vi.stubGlobal("PublicKeyCredential", class {});
  const onChallenge = vi.fn(),
    onSuccess = vi.fn();
  api.signIn.passkey
    .mockResolvedValueOnce({ data: { twoFactorRedirect: true } })
    .mockResolvedValueOnce({ data: { user: { id: "abc" } } });
  render(
    <PasskeySignIn
      disabled={false}
      onChallenge={onChallenge}
      onSuccess={onSuccess}
    />,
  );
  fireEvent.click(screen.getByRole("button"));
  await waitFor(() => expect(onChallenge).toHaveBeenCalledOnce());
  expect(onSuccess).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button"));
  await waitFor(() => expect(onSuccess).toHaveBeenCalledOnce());
});
it("keeps removal open when the server protects the last sign-in method", async () => {
  const close = vi.fn();
  api.passkey.deletePasskey.mockResolvedValue({
    error: { code: "LAST_SIGN_IN_METHOD" },
  });
  render(
    <PasskeyDialog
      action={{ kind: "remove", id: "abc", name: "Laptop" }}
      close={close}
    />,
  );
  fireEvent.click(
    await screen.findByRole("button", { name: "auth:passkey.remove" }),
  );
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "auth:passkey.last",
  );
  expect(close).not.toHaveBeenCalled();
});
it("sends a trimmed name to registration and handles cancellation", async () => {
  const close = vi.fn();
  api.passkey.addPasskey.mockResolvedValue({
    error: { code: "ERROR_CEREMONY_ABORTED" },
  });
  render(<PasskeyDialog action={{ kind: "add" }} close={close} />);
  fireEvent.change(await screen.findByRole("textbox"), {
    target: { value: " Laptop " },
  });
  fireEvent.click(screen.getByRole("button", { name: "auth:passkey.add" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "auth:passkey.failed",
  );
  expect(api.passkey.addPasskey).toHaveBeenCalledWith({ name: "Laptop" });
  expect(close).not.toHaveBeenCalled();
});
