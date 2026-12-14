import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Button,
  SettingsCard,
  SettingsRow,
  SettingsSection,
} from "../../../ui/upstream";
import type {
  ConnectorToolPolicy,
  GetConnectorResponse,
  ToolPoliciesPayload,
} from "../connector.type";
import { ConnectorToolPolicyRow } from "./connector-tool-policy-row";
import { PolicySelect } from "./policy-select";

const POLICIES: readonly ConnectorToolPolicy[] = [
  "always",
  "approval",
  "never",
];

const POLICY_LABEL_KEY: Record<ConnectorToolPolicy, string> = {
  always: "ai-studio.connectors.policies.always",
  approval: "ai-studio.connectors.policies.approval",
  never: "ai-studio.connectors.policies.never",
};

export interface ConnectorPolicyInspectorProps {
  connector: GetConnectorResponse;
  canManage: boolean;
  saving: boolean;
  onSavePolicies: (policies: ToolPoliciesPayload) => Promise<void>;
}

export function ConnectorPolicyInspector({
  connector,
  canManage,
  saving,
  onSavePolicies,
}: ConnectorPolicyInspectorProps) {
  const { t } = useTranslation("quills");
  const [readDefault, setReadDefault] = useState<ConnectorToolPolicy>(
    connector.toolPolicies.groupDefaults.read,
  );
  const [writeDefault, setWriteDefault] = useState<ConnectorToolPolicy>(
    connector.toolPolicies.groupDefaults.write,
  );
  const [overrides, setOverrides] = useState<
    Record<string, ConnectorToolPolicy>
  >(() =>
    Object.fromEntries(
      connector.toolPolicies.tools.map((entry) => [entry.name, entry.policy]),
    ),
  );

  useEffect(() => {
    setReadDefault(connector.toolPolicies.groupDefaults.read);
    setWriteDefault(connector.toolPolicies.groupDefaults.write);
    setOverrides(
      Object.fromEntries(
        connector.toolPolicies.tools.map((entry) => [entry.name, entry.policy]),
      ),
    );
  }, [connector]);

  const policyOptions = POLICIES.map((value) => ({
    value,
    label: t(POLICY_LABEL_KEY[value]),
  }));

  const setToolOverride = (
    name: string,
    policy: ConnectorToolPolicy | null,
  ) => {
    setOverrides((prev) => {
      const next = { ...prev };
      if (policy === null) delete next[name];
      else next[name] = policy;
      return next;
    });
  };

  return (
    <SettingsSection
      title={t("ai-studio.connectors.inspectorTitle", { name: connector.name })}
      description={t("ai-studio.connectors.inspectorDescription")}
      action={
        canManage ? (
          <Button
            type="button"
            size="sm"
            disabled={saving}
            onClick={() =>
              void onSavePolicies({
                groupDefaults: { read: readDefault, write: writeDefault },
                tools: Object.entries(overrides).map(([name, policy]) => ({
                  name,
                  policy,
                })),
              })
            }
          >
            {saving ? t("ai-studio.common.saving") : t("ai-studio.common.save")}
          </Button>
        ) : undefined
      }
    >
      <SettingsCard>
        <SettingsRow title={t("ai-studio.connectors.readDefault")}>
          <PolicySelect
            value={readDefault}
            options={policyOptions}
            disabled={!canManage || saving}
            ariaLabel={t("ai-studio.connectors.readDefault")}
            className="w-44"
            onChange={(value) => setReadDefault(value as ConnectorToolPolicy)}
          />
        </SettingsRow>
        <SettingsRow title={t("ai-studio.connectors.writeDefault")}>
          <PolicySelect
            value={writeDefault}
            options={policyOptions}
            disabled={!canManage || saving}
            ariaLabel={t("ai-studio.connectors.writeDefault")}
            className="w-44"
            onChange={(value) => setWriteDefault(value as ConnectorToolPolicy)}
          />
        </SettingsRow>
      </SettingsCard>
      <SettingsCard>
        {connector.tools.length === 0 ? (
          <p className="px-4 py-6 text-center text-xs text-muted-foreground">
            {t("ai-studio.connectors.noToolsDiscovered")}
          </p>
        ) : (
          connector.tools.map((tool) => (
            <ConnectorToolPolicyRow
              key={tool.name}
              tool={tool}
              defaultPolicy={tool.group === "read" ? readDefault : writeDefault}
              override={overrides[tool.name]}
              disabled={!canManage || saving}
              onSelect={(policy) => setToolOverride(tool.name, policy)}
            />
          ))
        )}
      </SettingsCard>
    </SettingsSection>
  );
}
