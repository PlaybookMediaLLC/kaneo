import type { QuillsActor } from "../../../database/quills/client";
import type { helpCenterArticles } from "../../../database/quills/schema/kb";

export const HC_LOCALES = ["fr", "es", "de"] as const;
export type HcLocale = (typeof HC_LOCALES)[number];

export type ArticleRef = {
  id: typeof helpCenterArticles.$inferSelect.id;
  title: string;
  description: string | null;
};

const DAY = 86_400_000;

export const HC_LOCALE_LABELS: Record<
  HcLocale,
  { prefix: string; intro: string; steps: string }
> = {
  fr: {
    prefix: "[FR]",
    intro:
      "Guide pratique traduit en français pour votre équipe support et vos clients.",
    steps:
      "1. Ouvrez la section concernée dans le portail.\n2. Vérifiez les paramètres actifs.\n3. Enregistrez et confirmez la mise à jour.",
  },
  es: {
    prefix: "[ES]",
    intro:
      "Guía práctica traducida al español para su equipo de soporte y clientes.",
    steps:
      "1. Abre la sección correspondiente en el portal.\n2. Revisa la configuración actual.\n3. Guarda los cambios y confirma el resultado.",
  },
  de: {
    prefix: "[DE]",
    intro: "Praxisleitfaden auf Deutsch für Ihr Support-Team und Ihre Kunden.",
    steps:
      "1. Öffnen Sie den entsprechenden Bereich im Portal.\n2. Prüfen Sie die aktuellen Einstellungen.\n3. Speichern und bestätigen Sie die Änderung.",
  },
};

export function buildFreshnessPatches(
  actor: QuillsActor,
  articles: ArticleRef[],
  now: number,
) {
  const ownerId = actor.principalId;
  const defs = [
    {
      idx: 0,
      set: {
        ownerId,
        lastReviewedAt: new Date(now - 45 * DAY),
        reviewBy: new Date(now + 45 * DAY),
        staleReason: "changelog_published",
        staleDetails:
          "Workspace Security navigation moved under Settings > Access in v2.4.",
        staleFlaggedAt: new Date(now - 2 * DAY),
        helpfulCount: 38,
        notHelpfulCount: 4,
      },
    },
    {
      idx: 1,
      set: {
        ownerId,
        lastReviewedAt: new Date(now - 60 * DAY),
        reviewBy: new Date(now + 30 * DAY),
        staleReason: "unhelpful_spike",
        staleDetails:
          "5 of the last 8 votes flagged outdated webhook signature headers.",
        staleFlaggedAt: new Date(now - 4 * DAY),
        helpfulCount: 14,
        notHelpfulCount: 7,
      },
    },
    {
      idx: 2,
      set: {
        ownerId,
        lastReviewedAt: new Date(now - 95 * DAY),
        reviewBy: new Date(now - 5 * DAY),
        helpfulCount: 22,
        notHelpfulCount: 1,
      },
    },
    {
      idx: 3,
      set: {
        ownerId,
        lastReviewedAt: new Date(now - 10 * DAY),
        reviewBy: new Date(now + 80 * DAY),
        helpfulCount: 51,
        notHelpfulCount: 2,
      },
    },
  ];
  return defs
    .filter((d) => Boolean(articles[d.idx]))
    .map((d) => ({ articleId: articles[d.idx]!.id, set: d.set }));
}
