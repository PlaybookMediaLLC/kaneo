import { brandText } from "@kaneo/branding";
import { useRef, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button, copyToClipboard } from "../../../ui/upstream";
import { tellCopy } from "../copy-rich";
import {
  platformEmbedSnippets,
  type EmbedPlatformId,
} from "../platform-snippets";
import { widgetSnippets } from "../share-links";
import { CodeBlock } from "./code-block";
import { InstallCode } from "./install-code";

export interface WidgetEmbedProps {
  workspaceId: string;
  /** The workspace slug in the SDK URL. */
  slug: string;
  /** The API base URL of this instance, ending in /api. */
  apiBase: string;
  /** The install code needs manage_settings. */
  canMintCode: boolean;
}

function PlatformStepList({
  steps,
}: {
  steps: { label: string; code: string }[];
}) {
  return (
    <>
      {steps.map((step) => (
        <div key={step.label} className="grid gap-2">
          <h3 className="text-sm font-medium">{step.label}</h3>
          <CodeBlock label={step.label} code={step.code} />
        </div>
      ))}
    </>
  );
}

function HtmlEmbedDetails({
  code,
}: {
  code: ReturnType<typeof widgetSnippets>;
}) {
  const { t } = useTranslation("quills");
  const htmlSteps = [
    { label: t("team-share.widget.load"), code: code.load },
    { label: t("team-share.widget.start"), code: code.start },
  ];
  return (
    <>
      <PlatformStepList steps={htmlSteps} />
      <div className="grid gap-2 border-t border-border pt-4">
        <h3 className="text-sm font-medium">
          {t("team-share.widget.identify")}
        </h3>
        <p className="text-sm text-muted-foreground">
          {t("team-share.widget.identifyText")}
        </p>
        <CodeBlock
          label={t("team-share.widget.identify")}
          code={code.identify}
        />
        <CodeBlock
          label={t("team-share.widget.serverSign")}
          code={code.serverSign}
        />
      </div>
      <div className="grid gap-2 border-t border-border pt-4">
        <h3 className="text-sm font-medium">{t("team-share.widget.proxy")}</h3>
        <p className="text-sm text-muted-foreground">
          {t("team-share.widget.proxyText")}
        </p>
        <CodeBlock label={t("team-share.widget.proxy")} code={code.proxy} />
      </div>
    </>
  );
}

function PlatformTabList({
  items,
  selectedId,
  ariaLabel,
  onSelect,
}: {
  items: Array<{ id: EmbedPlatformId; label: string }>;
  selectedId: EmbedPlatformId;
  ariaLabel: string;
  onSelect: (id: EmbedPlatformId) => void;
}) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const onKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    let next = -1;
    if (event.key === "ArrowRight") next = (index + 1) % items.length;
    else if (event.key === "ArrowLeft")
      next = (index - 1 + items.length) % items.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = items.length - 1;
    if (next < 0) return;
    event.preventDefault();
    const target = items[next];
    if (!target) return;
    onSelect(target.id);
    tabRefs.current[next]?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="flex flex-wrap gap-1.5"
    >
      {items.map((item, index) => {
        const isSelected = selectedId === item.id;
        return (
          <Button
            key={item.id}
            ref={(el) => {
              tabRefs.current[index] = el;
            }}
            id={`widget-platform-tab-${item.id}`}
            type="button"
            role="tab"
            aria-selected={isSelected}
            aria-controls={`widget-platform-panel-${item.id}`}
            tabIndex={isSelected ? 0 : -1}
            variant={isSelected ? "default" : "outline"}
            size="sm"
            className="rounded-full"
            onClick={() => onSelect(item.id)}
            onKeyDown={(event) => onKeyDown(event, index)}
          >
            {item.label}
          </Button>
        );
      })}
    </div>
  );
}

/** Multi-platform widget & support agent embed snippets, install code and docs link. */
export function WidgetEmbed({
  workspaceId,
  slug,
  apiBase,
  canMintCode,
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
