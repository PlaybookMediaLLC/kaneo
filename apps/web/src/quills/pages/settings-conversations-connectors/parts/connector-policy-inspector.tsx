import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type {
  ConnectorToolItem,
  ConnectorToolPolicy,
  GetConnectorResponse,
} from "../../../api/team/connectors";
import {
  Badge,
  Button,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SettingsCard,
  SettingsRow,
  SettingsSection,
} from "../../../ui/upstream";

const POLICIES: readonly ConnectorToolPolicy[] = [
  "always",
  "approval",
  "never",
];

function PolicySelect({
  value,
  options,
  disabled,
  ariaLabel,
  className,
  onChange,
}: {
  value: string;
  options: { value: string; label: string }[];
  disabled: boolean;
  ariaLabel?: string;
  className?: string;
  onChange: (value: string) => void;
}) {
  return (
    <Select
      items={options}
      value={value}
      disabled={disabled}
      onValueChange={(next) => {
        if (next) onChange(next);
      }}
    >
      <SelectTrigger size="sm" className={className} aria-label={ariaLabel}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

function ConnectorToolPolicyRow({
  tool,
  defaultPolicy,
  override,
  disabled,
  onSelect,
}: {
  tool: ConnectorToolItem;
  defaultPolicy: ConnectorToolPolicy;
  override: ConnectorToolPolicy | undefined;
  disabled: boolean;
  onSelect: (policy: ConnectorToolPolicy | null) => void;
}) {
  const { t } = useTranslation("quills");
  const options = [
    {
      value: "default",
      label: t("ai-studio.connectors.overrideDefault", {
        policy: t(`ai-studio.connectors.policies.${defaultPolicy}`),
      }),
    },
    ...POLICIES.map((policy) => ({
      value: policy,
      label: t(`ai-studio.connectors.policies.${policy}`),
    })),
  ];

  return (
    <SettingsRow
      title={tool.title ?? tool.name}
      description={tool.description ?? tool.name}
      badge={
        <div className="flex items-center gap-1.5">
          <Badge variant="outline">
            {tool.group === "read"
              ? t("ai-studio.common.read")
              : t("ai-studio.common.write")}
          </Badge>
          {tool.destructive ? (
            <Badge variant="destructive">
              {t("ai-studio.connectors.destructiveBadge")}
            </Badge>
          ) : null}
        </div>
      }
    >
      <PolicySelect
        value={override ?? "default"}
        options={options}
        disabled={disabled}
        ariaLabel={tool.title ?? tool.name}
        className="w-52"
        onChange={(value) =>
          onSelect(value === "default" ? null : (value as ConnectorToolPolicy))
        }
      />
    </SettingsRow>
  );
}

export interface ConnectorPolicyInspectorProps {
  connector: GetConnectorResponse;
  canManage: boolean;
  saving: boolean;
  onSavePolicies: (policies: {
    groupDefaults: { read: ConnectorToolPolicy; write: ConnectorToolPolicy };
    tools: Array<{ name: string; policy: ConnectorToolPolicy }>;
  }) => Promise<void>;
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
    label: t(`ai-studio.connectors.policies.${value}`),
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
            className="w-44"
            onChange={(value) => setReadDefault(value as ConnectorToolPolicy)}
          />
        </SettingsRow>
        <SettingsRow title={t("ai-studio.connectors.writeDefault")}>
          <PolicySelect
            value={writeDefault}
            options={policyOptions}
            disabled={!canManage || saving}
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
