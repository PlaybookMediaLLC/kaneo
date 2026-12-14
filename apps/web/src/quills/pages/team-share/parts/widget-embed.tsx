import { brandText } from "@kaneo/branding";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, copyToClipboard } from "../../../ui/upstream";
import { tellCopy } from "../copy-rich";
import {
  platformEmbedSnippets,
  type EmbedPlatformId,
} from "../platform-snippets";
import { widgetSnippets } from "../share-links";
import { HtmlEmbedDetails } from "./html-embed-details";
import { InstallCode } from "./install-code";
import { PlatformStepList } from "./platform-step-list";
import { PlatformTabList } from "./platform-tab-list";
import { WidgetHealth } from "./widget-health";

export interface WidgetEmbedProps {
  workspaceId: string;
  /** The workspace slug in the SDK URL. */
  slug: string;
  /** The API base URL of this instance, ending in /api. */
  apiBase: string;
  /** The install code needs manage_settings. */
  canMintCode: boolean;
  fromSetup?: boolean;
}

/** Multi-platform widget & support agent embed snippets, install code and docs link. */
export function WidgetEmbed({
  workspaceId,
  slug,
  apiBase,
  canMintCode,
  fromSetup = false,
}: WidgetEmbedProps) {
  const { t } = useTranslation("quills");
  const [platform, setPlatform] = useState<EmbedPlatformId>("html");
  const code = widgetSnippets(apiBase, slug);
  const platforms = platformEmbedSnippets(apiBase, slug);
  const tabItems: Array<{ id: EmbedPlatformId; label: string }> = [
    { id: "html", label: t("team-share.widget.platformHtml") },
    ...platforms.map((item) => ({ id: item.id, label: item.label })),
  ];
  const selected = platforms.find((item) => item.id === platform);

  const copyPayload = selected
    ? [
        ...(selected.install ? [selected.install] : []),
        ...selected.steps.map((step) => step.code),
      ].join("\n\n")
    : [code.load, code.start, code.identify].join("\n");

  const selectedSteps = selected
    ? [
        ...(selected.install
          ? [
              {
                label: t("team-share.widget.installCommand"),
                code: selected.install,
              },
            ]
          : []),
        ...selected.steps,
      ]
    : [];

  return (
    <div className="grid gap-4">
      <WidgetHealth
        workspaceId={workspaceId}
        apiBase={apiBase}
        canManage={canMintCode}
        fromSetup={fromSetup}
      />
      <PlatformTabList
        items={tabItems}
        selectedId={platform}
        ariaLabel={t("team-share.widget.platformsLabel")}
        onSelect={setPlatform}
      />

      <div
        role="tabpanel"
        id={`widget-platform-panel-${platform}`}
        aria-labelledby={`widget-platform-tab-${platform}`}
        tabIndex={0}
        className="grid gap-4"
      >
        {selected ? (
          <PlatformStepList steps={selectedSteps} />
        ) : (
          <HtmlEmbedDetails code={code} />
        )}
      </div>

      <div className="grid gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Button
            className="rounded-full"
            onClick={() => void tellCopy(copyToClipboard(copyPayload), t)}
          >
            {t("team-share.widget.copyAll")}
          </Button>
          <a
            href={brandText("https://kaneo.app/docs/quills/widget")}
            target="_blank"
            rel="noreferrer"
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            {t("team-share.widget.docs")}
          </a>
        </div>
        {canMintCode ? (
          <div className="min-w-0">
            <InstallCode
              key={workspaceId}
              workspaceId={workspaceId}
              slug={slug}
              apiBase={apiBase}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
