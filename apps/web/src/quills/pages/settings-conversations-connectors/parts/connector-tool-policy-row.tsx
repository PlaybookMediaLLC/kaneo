import { useTranslation } from "react-i18next";
import { Badge, SettingsRow } from "../../../ui/upstream";
import type { ConnectorToolItem, ConnectorToolPolicy } from "../connector.type";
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

export interface ConnectorToolPolicyRowProps {
  tool: ConnectorToolItem;
  defaultPolicy: ConnectorToolPolicy;
  override: ConnectorToolPolicy | undefined;
  disabled: boolean;
  onSelect: (policy: ConnectorToolPolicy | null) => void;
}

export function ConnectorToolPolicyRow({
  tool,
  defaultPolicy,
  override,
  disabled,
  onSelect,
}: ConnectorToolPolicyRowProps) {
  const { t } = useTranslation("quills");
  const options = [
    {
      value: "default",
      label: t("ai-studio.connectors.overrideDefault", {
        policy: t(POLICY_LABEL_KEY[defaultPolicy]),
      }),
    },
    ...POLICIES.map((policy) => ({
      value: policy,
      label: t(POLICY_LABEL_KEY[policy]),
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
