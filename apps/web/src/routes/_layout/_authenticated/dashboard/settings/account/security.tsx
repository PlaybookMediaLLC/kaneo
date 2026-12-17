import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { ChangePasswordSettings } from "@/components/account/change-password/change-password-settings";
import useGetConfig from "@/hooks/queries/config/use-get-config";
import { authClient } from "@/lib/auth-client";
import { PasskeySettings } from "@/components/account/passkeys/passkey-settings";
import { TwoFactorSettings } from "@/components/account/two-factor/two-factor-settings";
import { ActiveSessionsSettings } from "@/components/account/sessions/active-sessions-settings";
import PageTitle from "@/components/page-title";
import { SettingsPage } from "@/components/settings/settings-page";

export const Route = createFileRoute(
  "/_layout/_authenticated/dashboard/settings/account/security",
)({
  component: RouteComponent,
});

function RouteComponent() {
  const { t } = useTranslation();
  const { data } = authClient.useSession();
  const { data: config } = useGetConfig();

  return (
    <>
      <PageTitle title={t("settings:securityPage.pageTitle")} />
      <SettingsPage
        title={t("settings:securityPage.title")}
        description={t("settings:securityPage.subtitle")}
      >
        <ChangePasswordSettings />
        <TwoFactorSettings />
        {data &&
          !data.user.isAnonymous &&
          config &&
          !config.disableLoginForm && (
            <PasskeySettings key={data.user.id} userId={data.user.id} />
          )}
        <ActiveSessionsSettings />
      </SettingsPage>
    </>
  );
}
