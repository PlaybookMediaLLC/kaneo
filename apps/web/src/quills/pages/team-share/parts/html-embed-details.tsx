import { useTranslation } from "react-i18next";
import type { widgetSnippets } from "../share-links";
import { CodeBlock } from "./code-block";
import { PlatformStepList } from "./platform-step-list";
import { SnippetPicker } from "./snippet-picker";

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
        <SnippetPicker
          options={code.serverSigners}
          ariaLabel={t("team-share.widget.serverSignersLabel")}
          codeLabel={(opt) =>
            t("team-share.widget.serverSignLang", { lang: opt.label })
          }
        />
      </div>
      <div className="grid gap-2 border-t border-border pt-4">
        <h3 className="text-sm font-medium">{t("team-share.widget.csp")}</h3>
        <p className="text-sm text-muted-foreground">
          {t("team-share.widget.cspText")}
        </p>
        <SnippetPicker
          options={code.csp}
          ariaLabel={t("team-share.widget.cspLabel")}
          codeLabel={(opt) =>
            t("team-share.widget.cspTarget", { target: opt.label })
          }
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
