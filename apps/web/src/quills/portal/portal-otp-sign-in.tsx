import { portalReturnPath } from "../core/portal-return-path";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { PortalForm } from "../ui/portal-form";
import { authClient, Button, Input } from "../ui/upstream";

const emailSchema = z.object({ email: z.string().trim().pipe(z.email()) });
const codeSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/),
});
export function PortalOtpSignIn() {
  const { t } = useTranslation("quills");
  const [email, setEmail] = useState<string | null>(null);
  return (
    <div className="mt-4 max-w-sm rounded-lg border bg-card p-4 text-left">
      <p className="text-sm font-medium">{t("core.otp.title")}</p>
      {email === null ? (
        <PortalForm
          key="email"
          schema={emailSchema}
          defaultValues={{ email: "" }}
          submitKey="core.otp.sendCode"
          onSubmit={async (values) => {
            try {
              const response = await authClient.emailOtp.sendVerificationOtp({
                email: values.email,
                type: "sign-in",
              });
              if (response.error) return { kind: "failed" };
              setEmail(values.email);
            } catch {
              return { kind: "failed" };
            }
          }}
        >
          {(form) => (
            <>
              <Input
                type="email"
                required
                disabled={form.formState.isSubmitting}
                placeholder={t("core.otp.emailPlaceholder")}
                aria-label={t("core.otp.emailPlaceholder")}
                aria-invalid={Boolean(form.formState.errors.email)}
                aria-describedby={
                  form.formState.errors.email ? "portal-email-error" : undefined
                }
                {...form.register("email")}
              />
              {form.formState.errors.email?.message ? (
                <p id="portal-email-error" role="alert">
                  {String(form.formState.errors.email.message)}
                </p>
              ) : null}
            </>
          )}
        </PortalForm>
      ) : (
        <PortalForm
          key="code"
          schema={codeSchema}
          defaultValues={{ code: "" }}
          submitKey="core.otp.verify"
          onSubmit={async ({ code }) => {
            try {
              const response = await authClient.signIn.emailOtp({
                email,
                otp: code,
              });
              if (response.error) return { kind: "failed" };
              if (
                response.data &&
                "twoFactorRedirect" in response.data &&
                response.data.twoFactorRedirect
              ) {
                window.location.assign(
                  "/auth/sign-in?" +
                    new URLSearchParams({
                      challenge: "totp",
                      redirect: portalReturnPath(window.location.href),
                    }),
                );
                return;
              }
              window.location.reload();
            } catch {
              return { kind: "failed" };
            }
          }}
        >
          {(form) => (
            <>
              <p className="text-xs text-muted-foreground">
                {t("core.otp.sentHint", { email })}
              </p>
              <Input
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                maxLength={6}
                disabled={form.formState.isSubmitting}
                placeholder={t("core.otp.codePlaceholder")}
                aria-label={t("core.otp.codePlaceholder")}
                aria-invalid={Boolean(form.formState.errors.code)}
                aria-describedby={
                  form.formState.errors.code ? "portal-code-error" : undefined
                }
                {...form.register("code")}
              />
              {form.formState.errors.code?.message ? (
                <p id="portal-code-error" role="alert">
                  {String(form.formState.errors.code.message)}
                </p>
              ) : null}
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={form.formState.isSubmitting}
                onClick={() => setEmail(null)}
              >
                {t("core.otp.changeEmail")}
              </Button>
            </>
          )}
        </PortalForm>
      )}
    </div>
  );
}
