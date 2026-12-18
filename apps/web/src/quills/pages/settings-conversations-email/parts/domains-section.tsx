import { Globe, Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { GetEmailChannelConfigResponse } from "../../../api/team/get-email-channel-config";
import { problemOf } from "../../../core/problem-of";
import { useCreateSendingDomain } from "../../../hooks/team/use-create-sending-domain";
import { useTeamRuntime } from "../../../team/runtime";
import {
  Button,
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogPopup,
  DialogTitle,
  SettingsCard,
  SettingsEmpty,
  SettingsSection,
  toast,
} from "../../../ui/upstream";
import { DomainForm } from "./domain-form";
import { DomainRows } from "./domain-rows";

export interface DomainsSectionProps {
  workspaceId: string;
  domains: GetEmailChannelConfigResponse["domains"];
  fromSetup?: boolean;
}

/** Custom email sending domains list and creation dialog. */
export function DomainsSection({
  workspaceId,
  domains,
  fromSetup = false,
}: DomainsSectionProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const createDomain = useCreateSendingDomain(team.viewer);
  const [addingDomain, setAddingDomain] = useState(false);
  return (
    <>
      <SettingsSection
        title={t("settings-conversations.email.domains")}
        action={
          team.permissions.manageSettings ? (
            <Button
              variant="secondary"
              size="sm"
              className="rounded-full"
              onClick={() => setAddingDomain(true)}
            >
              <Plus aria-hidden="true" />
              {t("settings-conversations.email.addDomain")}
            </Button>
          ) : null
        }
      >
        <SettingsCard>
          {domains.length ? (
            domains.map((domain) => (
              <DomainRows
                key={domain.id}
                workspaceId={workspaceId}
                domain={domain}
                fromSetup={fromSetup}
              />
            ))
          ) : (
            <SettingsEmpty
              icon={<Globe />}
              title={t("settings-conversations.email.noDomains")}
              description={t("settings-conversations.email.noDomainsText")}
            />
          )}
        </SettingsCard>
      </SettingsSection>
      <Dialog open={addingDomain} onOpenChange={setAddingDomain}>
        <DialogPopup>
          <DialogHeader>
            <DialogTitle>
              {t("settings-conversations.email.addDomain")}
            </DialogTitle>
            <DialogDescription>
              {t("settings-conversations.email.addDomainText")}
            </DialogDescription>
          </DialogHeader>
          <DomainForm
            onSubmit={async (json) => {
              const problem = await problemOf(
                createDomain.mutateAsync({ param: { workspaceId }, json }),
              );
              if (!problem) {
                setAddingDomain(false);
                if (fromSetup)
                  toast.success(t("team.setup.toasts.domainAdded"));
              }
              return problem;
            }}
          />
        </DialogPopup>
      </Dialog>
    </>
  );
}
