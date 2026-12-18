import {
  typeIdColumn,
  typeIdColumnNullable,
  typeIdWithDefault,
} from "@kaneo/ids/drizzle";
import {
  boolean,
  foreignKey,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { quillsSchema, workspaceColumn, workspacePolicy } from "../tenancy";
import { boards } from "./boards";
import { brands } from "./brands";
import { helpCenterCategories } from "./kb";
import { teams } from "./teams";

export const supportProducts = quillsSchema
  .table(
    "support_products",
    {
      workspaceId: workspaceColumn(),
      id: typeIdWithDefault("support_product")("id").notNull(),
      slug: text("slug").notNull(),
      name: text("name").notNull(),
      color: text("color").notNull(),
      active: boolean("active").notNull().default(true),
      teamId: typeIdColumnNullable("team")("team_id"),
      brandId: typeIdColumnNullable("brand")("brand_id"),
      helpCategoryId: typeIdColumnNullable("kb_category")("help_category_id"),
      createdAt: timestamp("created_at", { withTimezone: true })
        .notNull()
        .defaultNow(),
      updatedAt: timestamp("updated_at", { withTimezone: true })
        .notNull()
        .defaultNow(),
    },
    (t) => [
      primaryKey({ columns: [t.workspaceId, t.id] }),
      uniqueIndex("support_products_slug_idx").on(t.workspaceId, t.slug),
      foreignKey({
        name: "support_products_team_fk",
        columns: [t.workspaceId, t.teamId],
        foreignColumns: [teams.workspaceId, teams.id],
      }).onDelete("set null"),
      foreignKey({
        name: "support_products_brand_fk",
        columns: [t.workspaceId, t.brandId],
        foreignColumns: [brands.workspaceId, brands.id],
      }).onDelete("set null"),
      foreignKey({
        name: "support_products_help_fk",
        columns: [t.workspaceId, t.helpCategoryId],
        foreignColumns: [
          helpCenterCategories.workspaceId,
          helpCenterCategories.id,
        ],
      }).onDelete("set null"),
      workspacePolicy(t.workspaceId),
    ],
  )
  .enableRLS();

// One owner per board, including boards adopted from an existing installation.
export const productBoards = quillsSchema
  .table(
    "support_product_boards",
    {
      workspaceId: workspaceColumn(),
      productId: typeIdColumn("support_product")("product_id").notNull(),
      boardId: typeIdColumn("board")("board_id").notNull(),
      membersOnly: boolean("members_only").notNull(),
    },
    (t) => [
      primaryKey({ columns: [t.workspaceId, t.boardId] }),
      uniqueIndex("support_product_boards_slot_idx").on(
        t.workspaceId,
        t.productId,
        t.membersOnly,
      ),
      foreignKey({
        name: "support_product_boards_product_fk",
        columns: [t.workspaceId, t.productId],
        foreignColumns: [supportProducts.workspaceId, supportProducts.id],
      }).onDelete("cascade"),
      foreignKey({
        name: "support_product_boards_board_fk",
        columns: [t.workspaceId, t.boardId],
        foreignColumns: [boards.workspaceId, boards.id],
      }).onDelete("cascade"),
      workspacePolicy(t.workspaceId),
    ],
  )
  .enableRLS();
