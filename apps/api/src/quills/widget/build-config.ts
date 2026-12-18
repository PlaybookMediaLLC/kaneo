import { aiConfig } from "../assistant/provider";
import { readWidgetAntiSpam } from "../framework/anti-spam";
import { durableBrandingImageUrl } from "../framework/files";
import { bool, parseJson, record, str } from "../settings/area";
import { resolveFlags } from "../settings/labs";
import { replyTimeOf } from "../settings/widget-reply-time";
import { widgetTabs } from "../settings/widget-tabs";

const hexColor = (value: unknown) => {
  const color = str(value)?.trim();
  return color && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(color) ? color : null;
};

function buildWidgetTheme(branding: Record<string, unknown>) {
  const mode = branding.themeMode;
  return {
    themeMode:
      mode === "light" || mode === "dark"
        ? (mode as "light" | "dark")
        : ("user" as const),
    lightPrimary: hexColor(record(branding.light).primary),
    lightPrimaryForeground: hexColor(record(branding.light).primaryForeground),
    darkPrimary: hexColor(record(branding.dark).primary),
    darkPrimaryForeground: hexColor(record(branding.dark).primaryForeground),
  };
}

function resolveWidgetTabs(
  stored: Record<string, unknown>,
  rawFlags: Record<string, unknown>,
) {
  const flags = resolveFlags(rawFlags);
  const baseTabs = widgetTabs(stored);
  return {
    ...baseTabs,
    changelog: baseTabs.changelog && flags.changelog,
    help: baseTabs.help && flags.helpCenter,
    messenger: baseTabs.messenger && flags.supportInbox,
    tickets: baseTabs.tickets && flags.supportTickets,
  };
}

function buildAntiSpamConfig(stored: Record<string, unknown>) {
  const antiSpam = readWidgetAntiSpam(stored);
  return {
    challengeMode: antiSpam.challengeMode,
    challengeProvider: antiSpam.challengeProvider,
    turnstileSiteKey:
      antiSpam.challengeProvider === "turnstile"
        ? (process.env.CLOUDFLARE_TURNSTILE_SITE_KEY ?? null)
        : null,
  };
}

function buildHomeConfig(stored: Record<string, unknown>) {
  const home = record(stored.home);
  return {
    greeting: str(home.greeting) ?? null,
    subtitle: str(home.subtitle) ?? null,
    showTeamAvatars: bool(home.showTeamAvatars, true),
  };
}

export function buildWidgetConfig(
  workspaceId: string,
  row:
    | {
        name: string;
        headerDisplayName: string | null;
        logoKey: string | null;
        widgetIconKey: string | null;
        showPoweredBy: boolean;
        widgetConfig: string | null;
        brandingConfig: string | null;
        featureFlags?: string | null;
      }
    | undefined,
) {
  const stored = parseJson(row?.widgetConfig ?? null);
  const branding = parseJson(row?.brandingConfig ?? null);
  const rawFlags = parseJson(row?.featureFlags ?? null);
  return {
    tabs: resolveWidgetTabs(stored, rawFlags),
    hmacRequired: true,
    ai: aiConfig() !== null && rawFlags.ai !== false,
    visitorAnalytics: bool(stored.visitorAnalytics, true),
    visitorDeviceTracking: bool(stored.visitorDeviceTracking, true),
    launcherGreeting: str(stored.launcherGreeting) ?? "",
    launcherLabel: str(stored.launcherLabel) ?? "",
    launcherIconUrl: durableBrandingImageUrl(
      workspaceId,
      "widget_icon",
      row?.widgetIconKey,
    ),
    brandName: row?.headerDisplayName?.trim() || row?.name || "",
    logoUrl: durableBrandingImageUrl(workspaceId, "logo", row?.logoKey),
    showPoweredBy: row?.showPoweredBy !== false,
    replyTime: replyTimeOf(stored.replyTime),
    home: buildHomeConfig(stored),
    position:
      stored.position === "bottom-left"
        ? ("left" as const)
        : ("right" as const),
    antiSpam: buildAntiSpamConfig(stored),
    theme: buildWidgetTheme(branding),
  };
}
