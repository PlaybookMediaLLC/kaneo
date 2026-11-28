import { fireEvent, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../test/render";
import { PortalOtpSignIn } from "./portal-otp-sign-in";
const auth = vi.hoisted(() => ({ send: vi.fn(), verify: vi.fn() }));
vi.mock("@/lib/auth-client", () => ({
  authClient: {
    emailOtp: { sendVerificationOtp: auth.send },
    signIn: { emailOtp: auth.verify },
  },
}));
it("requests an OTP explicitly and retains the code after a rejected verification", async () => {
  auth.send.mockResolvedValue({});
  auth.verify.mockResolvedValue({ error: { message: "Invalid code" } });
  const view = renderComponent(<PortalOtpSignIn />);
  fireEvent.change(view.getByLabelText("you@company.com"), {
    target: { value: "ada@example.test" },
  });
  fireEvent.click(
    view.getByRole("button", { name: "Email me a 6-digit code" }),
  );
  await waitFor(() =>
    expect(auth.send).toHaveBeenCalledWith({
      email: "ada@example.test",
      type: "sign-in",
    }),
  );
  const input = await view.findByLabelText("6-digit code");
  fireEvent.change(input, { target: { value: "123456" } });
  fireEvent.click(view.getByRole("button", { name: "Verify and continue" }));
  await waitFor(() =>
    expect(auth.verify).toHaveBeenCalledWith({
      email: "ada@example.test",
      otp: "123456",
    }),
  );
  expect(await view.findByRole("alert")).toBeVisible();
  expect(input).toHaveValue("123456");
  fireEvent.click(view.getByRole("button", { name: "Use another email" }));
  expect(view.getByLabelText("you@company.com")).toBeVisible();
});

it("explains invalid email and code input before making requests", async () => {
  auth.send.mockClear();
  auth.verify.mockClear();
  auth.send.mockResolvedValue({});
  const view = renderComponent(<PortalOtpSignIn />);
  const email = view.getByLabelText("you@company.com");
  fireEvent.change(email, { target: { value: "invalid" } });
  fireEvent.click(
    view.getByRole("button", { name: "Email me a 6-digit code" }),
  );
  expect(await view.findByRole("alert")).toHaveTextContent(
    "Check the format of this value.",
  );
  expect(email).toHaveAttribute("aria-invalid", "true");
  expect(auth.send).not.toHaveBeenCalled();
  fireEvent.change(email, { target: { value: "ada@example.test" } });
  fireEvent.click(
    view.getByRole("button", { name: "Email me a 6-digit code" }),
  );
  const code = await view.findByLabelText("6-digit code");
  for (const value of ["12345", "abcdef"]) {
    fireEvent.change(code, { target: { value } });
    fireEvent.click(view.getByRole("button", { name: "Verify and continue" }));
    expect(await view.findByRole("alert")).not.toBeEmptyDOMElement();
    expect(code).toHaveAttribute("aria-invalid", "true");
    expect(code).toHaveValue(value);
    expect(auth.verify).not.toHaveBeenCalled();
  }
});
