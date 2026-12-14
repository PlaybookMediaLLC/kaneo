import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { GetHelpCenterSettingsResponse } from "../../../api/team/get-help-center-settings";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Switch,
  Textarea,
} from "../../../ui/upstream";

export interface HcSettingsCardProps {
  settings: GetHelpCenterSettingsResponse;
  busy: boolean;
  onSave: (values: {
    homepageTitle: string;
    homepageDescription: string;
    seo: {
      metaDescription: string;
      indexable: boolean;
      structuredDataEnabled: boolean;
    };
    autoTranslate: {
      enabled: boolean;
      protectedTerms: string[];
    };
  }) => Promise<void>;
}

function useHcSettingsForm(
  settings: GetHelpCenterSettingsResponse,
  onSave: HcSettingsCardProps["onSave"],
) {
  const [homepageTitle, setHomepageTitle] = useState(settings.homepageTitle);
  const [homepageDescription, setHomepageDescription] = useState(
    settings.homepageDescription,
  );
  const [metaDescription, setMetaDescription] = useState(
    settings.seo.metaDescription,
  );
  const [indexable, setIndexable] = useState(settings.seo.indexable);
  const [structuredData, setStructuredData] = useState(
    settings.seo.structuredDataEnabled,
  );
  const [autoEnabled, setAutoEnabled] = useState(
    settings.autoTranslate.enabled,
  );
  const [termsText, setTermsText] = useState(
    settings.autoTranslate.protectedTerms.join(", "),
  );

  const handleSave = () => {
    const protectedTerms = termsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    void onSave({
      homepageTitle: homepageTitle.trim() || settings.homepageTitle,
      homepageDescription: homepageDescription.trim(),
      seo: {
        metaDescription: metaDescription.trim(),
        indexable,
        structuredDataEnabled: structuredData,
      },
      autoTranslate: { enabled: autoEnabled, protectedTerms },
    });
  };

  return {
    homepageTitle,
    setHomepageTitle,
    homepageDescription,
    setHomepageDescription,
    metaDescription,
    setMetaDescription,
    indexable,
    setIndexable,
    structuredData,
    setStructuredData,
    autoEnabled,
    setAutoEnabled,
    termsText,
    setTermsText,
    handleSave,
  };
}

export function HcSettingsCard({
  settings,
  busy,
  onSave,
}: HcSettingsCardProps) {
  const { t } = useTranslation("quills");
  const form = useHcSettingsForm(settings, onSave);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("content-admin.hc.settings.title")}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="space-y-1">
          <Label htmlFor="hc-set-title">
            {t("content-admin.hc.settings.homepageTitle")}
          </Label>
          <Input
            id="hc-set-title"
            value={form.homepageTitle}
            onChange={(e) => form.setHomepageTitle(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="hc-set-desc">
            {t("content-admin.hc.settings.homepageDescription")}
          </Label>
          <Textarea
            id="hc-set-desc"
            rows={2}
            value={form.homepageDescription}
            onChange={(e) => form.setHomepageDescription(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="hc-set-meta">
            {t("content-admin.hc.settings.metaDescription")}
          </Label>
          <Input
            id="hc-set-meta"
            value={form.metaDescription}
            onChange={(e) => form.setMetaDescription(e.target.value)}
          />
        </div>
        <div className="flex items-center justify-between">
          <Label htmlFor="hc-set-indexable">
            {t("content-admin.hc.settings.indexable")}
          </Label>
          <Switch
            id="hc-set-indexable"
            checked={form.indexable}
            onCheckedChange={form.setIndexable}
          />
        </div>
        <div className="flex items-center justify-between">
          <Label htmlFor="hc-set-structured">
            {t("content-admin.hc.settings.structuredData")}
          </Label>
          <Switch
            id="hc-set-structured"
            checked={form.structuredData}
            onCheckedChange={form.setStructuredData}
          />
        </div>
        <div className="flex items-center justify-between">
          <Label htmlFor="hc-set-auto">
            {t("content-admin.hc.settings.autoTranslate")}
          </Label>
          <Switch
            id="hc-set-auto"
            checked={form.autoEnabled}
            onCheckedChange={form.setAutoEnabled}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="hc-set-terms">
            {t("content-admin.hc.settings.protectedTerms")}
          </Label>
          <Input
            id="hc-set-terms"
            value={form.termsText}
            onChange={(e) => form.setTermsText(e.target.value)}
            placeholder={t(
              "content-admin.hc.settings.protectedTermsPlaceholder",
            )}
          />
        </div>
        <div className="flex justify-end pt-2">
          <Button
            type="button"
            size="sm"
            loading={busy}
            disabled={busy}
            onClick={form.handleSave}
          >
            {t("content-admin.common.save")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
