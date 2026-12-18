import { StethoscopeIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsSection } from "@/components/settings/settings-section";
import type { AdminSystemStatus } from "@/fetchers/admin/system-types";
import { ServiceStatusBadge } from "./service-status-badge";
import { SystemStatusRow } from "./system-status-row";

type DoctorChecks = NonNullable<AdminSystemStatus["doctor"]>;

type DoctorSectionProps = {
  checks?: DoctorChecks;
};

const LABEL_KEYS: Record<string, string> = {
  public_url: "settings:adminSystem.doctor.publicUrl",
  pgvector: "settings:adminSystem.doctor.pgvector",
  storage: "settings:adminSystem.doctor.storage",
  email: "settings:adminSystem.doctor.email",
  inbound_email: "settings:adminSystem.doctor.inboundEmail",
  ai_provider: "settings:adminSystem.doctor.aiProvider",
};

/** Self-hosted First-Run Doctor diagnostics and remediation hints (#303). */
export function DoctorSection({ checks }: DoctorSectionProps) {
  const { t } = useTranslation();
  if (!checks?.length) return null;

  return (
    <SettingsSection title={t("settings:adminSystem.doctor.title")}>
      <SettingsCard>
        {checks.map((check) => (
          <SystemStatusRow
            key={check.id}
            icon={<StethoscopeIcon />}
            title={t(LABEL_KEYS[check.id] ?? check.id)}
            description={
              check.remediation
                ? `${check.detail} — ${check.remediation}`
                : check.detail
            }
            status={<ServiceStatusBadge status={check.status} />}
          />
        ))}
      </SettingsCard>
    </SettingsSection>
  );
}
