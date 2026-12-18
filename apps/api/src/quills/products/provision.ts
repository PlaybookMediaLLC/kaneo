import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { z } from "../../openapi";
import {
  boards,
  DEFAULT_BOARD_ACCESS,
} from "../../database/quills/schema/boards";
import { boardProjects } from "../../database/quills/schema/platform-links";

import {
  supportProducts as products,
  productBoards,
} from "../../database/quills/schema/support-products";
import type { Database } from "../framework/define-route";
import {
  conflict,
  details,
  slug,
  validateDetails,
  missing,
  maxProducts,
} from "./model";

export const createInput = details.extend({
  slug,
  existingBoards: z
    .object({
      publicBoardId: flexibleToTypeIdSchema("board").openapi({
        description: "Existing public board without project links.",
      }),
      memberBoardId: flexibleToTypeIdSchema("board").openapi({
        description: "Existing board restricted to signed-in visitors.",
      }),
    })
    .optional()
    .openapi({
      description:
        "Adopt two existing boards without changing their access or posts. Omit to provision both.",
    }),
});

async function boardPair(db: Database, input: z.output<typeof createInput>) {
  const pair = input.existingBoards;
  if (pair) {
    const rows = await db
      .select({ id: boards.id, access: boards.access })
      .from(boards)
      .where(
        and(
          inArray(boards.id, [pair.publicBoardId, pair.memberBoardId]),
          isNull(boards.deletedAt),
          isNull(boards.visibleSegmentIds),
          sql`not exists (select 1 from ${boardProjects} where ${eq(boardProjects.boardId, boards.id)})`,
        ),
      )
      .limit(2)
      .for("update");
    const pub = rows.find((b) => b.id === pair.publicBoardId);
    const signed = rows.find((b) => b.id === pair.memberBoardId);
    if (
      pub?.access.view !== "anonymous" ||
      signed?.access.view !== "authenticated"
    )
      throw missing();
    return pair;
  }
  const [pub, signed] = await db
    .insert(boards)
    .values([
      {
        name: input.name + " feedback",
        slug: input.slug + "-feedback",
        access: DEFAULT_BOARD_ACCESS,
      },
      {
        name: input.name + " feedback (signed in)",
        slug: input.slug + "-members",
        access: {
          ...DEFAULT_BOARD_ACCESS,
          view: "authenticated",
          vote: "authenticated",
          comment: "authenticated",
          submit: "authenticated",
        },
      },
    ])
    .onConflictDoNothing()
    .returning({ id: boards.id, slug: boards.slug });
  if (!pub || !signed) throw conflict();
  return pub.slug === input.slug + "-feedback"
    ? { publicBoardId: pub.id, memberBoardId: signed.id }
    : { publicBoardId: signed.id, memberBoardId: pub.id };
}

export async function provisionProduct(
  db: Database,
  workspaceId: string,
  input: z.output<typeof createInput>,
) {
  const fields = await validateDetails(db, input);
  await db.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${"support-products:" + workspaceId},0))`,
  );
  const rows = await db
    .select({ id: products.id })
    .from(products)
    .limit(maxProducts);
  if (rows.length >= maxProducts)
    throw new HTTPException(409, {
      message: "Workspace product limit reached",
    });
  const [product] = await db
    .insert(products)
    .values({ ...fields, slug: input.slug })
    .onConflictDoNothing()
    .returning({ id: products.id });
  if (!product) throw conflict();
  const pair = await boardPair(db, input);
  const linked = await db
    .insert(productBoards)
    .values([
      {
        productId: product.id,
        boardId: pair.publicBoardId,
        membersOnly: false,
      },
      { productId: product.id, boardId: pair.memberBoardId, membersOnly: true },
    ])
    .onConflictDoNothing()
    .returning({ id: productBoards.boardId });
  if (linked.length !== 2) throw conflict();
  return { ...fields, id: product.id, slug: input.slug, active: true, ...pair };
}
