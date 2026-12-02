import { z } from "../openapi";

export const projectIdParam = z.object({
  projectId: z.string().openapi({
    description: "ID of the project.",
    example: "cef5d6uaajgxwpe38vkp4khl",
  }),
});

export const columnParam = z.object({
  id: z.string().openapi({
    description: "ID of the column.",
    example: "m4e9zz9dn4huwwyxp542ewhm",
  }),
});

export const createColumnBody = z.object({
  name: z.string().openapi({
    description:
      "Display name of the column. The column's slug is derived from it: Unicode NFKC normalized, lowercased, with each run of characters other than letters, marks and digits replaced by `-`, and a numeric suffix such as `-2` when another column in the project has the same slug. The name must contain at least one letter or digit, and must not produce `planned` or `archived`, which are reserved for virtual task statuses.",
    example: "QA Review",
  }),
  icon: z.string().optional().openapi({
    description:
      "Icon name of the column, stored as given. The web app uses Lucide icon names such as `Circle`, `CircleDot`, `Search` or `CheckCircle2`. When omitted or empty, the column has no icon.",
    example: "Search",
  }),
  color: z.string().optional().openapi({
    description:
      "Color of the column, stored as given. When omitted or empty, the column has no color.",
  }),
  isFinal: z.boolean().optional().openapi({
    description:
      "Whether tasks in this column count as completed. Defaults to false.",
    example: false,
  }),
});

export const updateColumnBody = z.object({
  name: z.string().optional().openapi({
    description:
      "New display name of the column. The slug does not change, because tasks store it as their status. Omit to keep the current name.",
    example: "QA Review",
  }),
  icon: z.string().nullable().optional().openapi({
    description:
      "Icon name of the column, stored as given, or null to remove the icon. Omit to keep the current icon.",
    example: "Search",
  }),
  color: z.string().nullable().optional().openapi({
    description:
      "Color of the column, stored as given, or null to remove the color. Omit to keep the current color.",
  }),
  isFinal: z.boolean().optional().openapi({
    description:
      "Whether tasks in this column count as completed. Omit to keep the current value. A change publishes a `column.finality_changed` event, and marking a column final makes repeating tasks in it create their next occurrence.",
    example: true,
  }),
});

export const reorderColumnsBody = z.object({
  columns: z
    .array(
      z.object({
        id: z.string().openapi({
          description: "ID of a column in the project.",
          example: "m4e9zz9dn4huwwyxp542ewhm",
        }),
        position: z.number().openapi({
          description:
            "New position of the column on the board, ascending. Stored as given.",
          example: 0,
        }),
      }),
    )
    .openapi({
      description:
        "Columns with their new positions. Each listed column gets the given position; columns left out keep theirs. A column from another project fails the whole request and nothing is changed.",
    }),
});
