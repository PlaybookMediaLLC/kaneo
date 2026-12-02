// Zod schemas of the help-center article and category translation routes.
// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import {
  nullableResponseTimestamp,
  responseTimestamp,
  z,
} from "../../../openapi";
import { locale } from "./shared";

export const articleTranslation = z
  .object({
    id: z.string().openapi({
      description: "Translation ID",
      example: "kb_article_translation_01jd3a1b3c5d7e9f1g3h5j7k9m",
    }),
    locale: z.string().openapi({
      description: "Locale code of the translation",
      example: "fr",
    }),
    title: z.string().openapi({
      description: "Translated title",
      example: "Réinitialiser votre mot de passe",
    }),
    description: z.string().nullable().openapi({
      description: "Translated summary; null when empty",
      example: "Retrouvez l'accès à votre compte en deux minutes",
    }),
    content: z.string().openapi({
      description: "Translated body in Markdown",
      example: "## Étapes\n\n1. Ouvrez **Connexion**.",
    }),
    status: z.enum(["draft", "published"]).openapi({
      description:
        "`draft`: hidden from visitors. `published`: shown when the article itself is published and the locale is enabled. Independent of the article's own state. Public reads show published translations only.",
    }),
    createdAt: responseTimestamp.openapi({
      description: "When the translation was created",
      example: "2026-11-18T14:32:05.000Z",
    }),
    updatedAt: responseTimestamp.openapi({
      description: "When the translation's text or status last changed",
      example: "2026-11-20T09:15:42.000Z",
    }),
  })
  .openapi("QuillsHelpCenterArticleTranslation");

export const categoryTranslation = z
  .object({
    id: z.string().openapi({
      description: "Translation ID",
      example: "kb_category_translation_01jd3b2c4d6e8f0g2h4j6k8m0n",
    }),
    locale: z.string().openapi({
      description: "Locale code of the translation",
      example: "fr",
    }),
    name: z.string().openapi({
      description:
        "Translated name; empty means untranslated, and the category is then hidden in that locale",
      example: "Facturation",
    }),
    description: z.string().nullable().openapi({
      description: "Translated description; null when empty",
      example: "Factures, moyens de paiement et changements de forfait",
    }),
    createdAt: responseTimestamp.openapi({
      description: "When the translation was created",
      example: "2026-11-18T14:32:05.000Z",
    }),
    updatedAt: responseTimestamp.openapi({
      description: "When the translation last changed",
      example: "2026-11-20T09:15:42.000Z",
    }),
  })
  .openapi("QuillsHelpCenterCategoryTranslation");

export const byLocale = z.object({
  locale: locale.openapi({
    description: "Locale code of the translation to delete",
    example: "fr",
  }),
});

const statusEntry = <S extends z.ZodType>(status: S) =>
  z.object({
    locale: z.string().openapi({
      description: "An enabled additional locale",
      example: "fr",
    }),
    status,
    updatedAt: nullableResponseTimestamp.openapi({
      description:
        "When the locale's translation last changed; null when there is none",
      example: "2026-11-20T09:15:42.000Z",
    }),
  });

export const articleTranslationList = z.object({
  translations: z.array(articleTranslation).openapi({
    description: "Stored translations, sorted by locale code",
  }),
  statuses: z
    .array(
      statusEntry(
        z.enum(["draft", "published", "untranslated"]).openapi({
          description:
            "`draft`: a translation exists but is hidden. `published`: a translation is shown to visitors. `untranslated`: no translation exists.",
        }),
      ),
    )
    .openapi({
      description:
        "Translation state for each enabled additional locale, in the order the locales were enabled",
    }),
});

export const articleTranslationBody = z.object({
  locale,
  title: z.string().trim().max(200).openapi({
    description: "Translated title, trimmed, up to 200 characters",
    example: "Réinitialiser votre mot de passe",
  }),
  description: z.string().trim().max(300).nullable().optional().openapi({
    description:
      "Translated summary, up to 300 characters. Left out, null or empty: no summary.",
    example: "Retrouvez l'accès à votre compte en deux minutes",
  }),
  content: z.string().max(100000).openapi({
    description:
      "Translated body in Markdown, up to 100,000 characters. A stored rich-text body is cleared.",
    example: "## Étapes\n\n1. Ouvrez **Connexion**.",
  }),
});

export const categoryTranslationList = z.object({
  translations: z.array(categoryTranslation).openapi({
    description: "Stored translations, sorted by locale code",
  }),
  statuses: z
    .array(
      statusEntry(
        z.enum(["translated", "untranslated"]).openapi({
          description:
            "`translated`: the translated name is not empty. `untranslated`: no translation, or an empty name.",
        }),
      ),
    )
    .openapi({
      description:
        "Translation state for each enabled additional locale, in the order the locales were enabled",
    }),
});

export const categoryTranslationBody = z.object({
  locale,
  name: z.string().trim().max(200).openapi({
    description:
      "Translated name, trimmed, up to 200 characters. Empty leaves the category hidden in that locale.",
    example: "Facturation",
  }),
  description: z.string().trim().max(2000).nullable().optional().openapi({
    description:
      "Translated description, up to 2,000 characters. Left out, null or empty: no description.",
    example: "Factures, moyens de paiement et changements de forfait",
  }),
});
