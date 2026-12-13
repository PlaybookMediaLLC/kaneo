import { useTranslation } from "react-i18next";
import type { widgetSnippets } from "../share-links";
import { CodeBlock } from "./code-block";
import { PlatformStepList } from "./platform-step-list";
import { CspSnippetPicker, ServerSignerPicker } from "./server-signers-and-csp";

export interface HtmlEmbedDetailsProps {
  code: ReturnType<typeof widgetSnippets>;
}

/** Script-tag embed steps, server identity signing, CSP, and proxy snippets. */
export function HtmlEmbedDetails({ code }: HtmlEmbedDetailsProps) {
  const { t } = useTranslation("quills");
  const htmlSteps = [
    { label: t("team-share.widget.oneLine"), code: code.oneLine },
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
        <ServerSignerPicker signers={code.serverSigners} />
      </div>
      <div className="grid gap-2 border-t border-border pt-4">
        <h3 className="text-sm font-medium">{t("team-share.widget.csp")}</h3>
        <p className="text-sm text-muted-foreground">
          {t("team-share.widget.cspText")}
        </p>
        <CspSnippetPicker snippets={code.csp} />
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
