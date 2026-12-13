import { and, asc, eq, ilike, ne, or, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { escapeLikePattern } from "../../search/like-pattern";
import { principal, user } from "../../database/quills/schema/auth";
import { companies } from "../../database/quills/schema/companies";
import { conversations } from "../../database/quills/schema/conversation";
import {
  ticketConversations,
  tickets,
} from "../../database/quills/schema/tickets";
import { companyAttributeDefinitions } from "../../database/quills/schema/company-attributes";
import { defineQuillsRoute } from "../framework/define-route";
import { revenueDenied, seesRevenue } from "../feedback/schemas";
import {
  attributeList,
  attributeListSchema,
  attributesInput,
  coerceAttributes,
  isCustomer,
  loadCustomer,
  person,
  personColumns,
  toPerson,
  type Db,
} from "./customer";

// Table-qualified: in a one-table select, drizzle writes ${companies.id} as a bare "id", which the
// subquery would bind to m.id.
const memberCount = sql<number>`(select count(*)::int from ${principal} m where m.company_id = ${companies}.id and m.kaneo_user_id is null and m.test_owner_principal_id is null)`;
const companyFields = {
  id: companies.id,
  name: companies.name,
  domain: companies.domain,
  externalId: companies.externalId,
  plan: companies.plan,
  mrrCents: companies.mrrCents,
  churnRisk: companies.churnRisk,
  size: companies.size,
  website: companies.website,
  industry: companies.industry,
  source: companies.source,
  customAttributes: companies.customAttributes,
  memberCount,
  createdAt: companies.createdAt,
  updatedAt: companies.updatedAt,
};
const company = z
  .object({
    id: z.string().openapi({
      description: "Company ID (TypeID).",
      example: "company_01m8rz8c9kfk282gerr2zmvjm7",
    }),
    name: z.string().openapi({
      description: "Display name of the company.",
      example: "Acme Corp",
    }),
    domain: z.string().nullable().openapi({
      description:
        "Email domain of the company. Unique in the workspace, ignoring case. Null when unset.",
      example: "example.com",
    }),
    externalId: z.string().nullable().openapi({
      description:
        "ID of the company in an external system, such as a CRM. Unique in the workspace. Null when unset.",
      example: "crm_48213",
    }),
    plan: z.string().nullable().openapi({
      description: "Free-text plan label. Null when unset.",
      example: "Scale",
    }),
    mrrCents: z.number().nullable().openapi({
      description:
        "Monthly recurring revenue in cents (hundredths of the currency unit; no currency is stored), so `125050` is 1,250.50. Null when unset, and always null when the caller lacks the `view_revenue` permission.",
      example: 125050,
    }),
    churnRisk: z.boolean().openapi({
      description:
        "Whether the company is flagged as at risk of churning. Feedback demand reports give at-risk companies more weight.",
      example: false,
    }),
    size: z.string().nullable().openapi({
      description: "Free-text company size. Null when unset.",
      example: "51-200",
    }),
    website: z.string().nullable().openapi({
      description:
        "Website of the company, as entered; it isn't checked to be a URL. Null when unset.",
      example: "https://example.com",
    }),
    industry: z.string().nullable().openapi({
      description: "Free-text industry. Null when unset.",
      example: "Software",
    }),
    source: z.string().openapi({
      description:
        "How the company was created. `manual`: by a teammate in the app (create, CSV import, or attaching a customer by name); `api`: by an integration, such as the `companies` claim of a signed widget identity.",
      example: "manual",
    }),
    attributes: attributeListSchema,
    memberCount: z.number().openapi({
      description:
        "Number of people linked to the company. Teammates and test customers are not counted.",
      example: 12,
    }),
    createdAt: responseTimestamp.openapi({
      description: "Time the company was created, in ISO 8601 UTC.",
      example: "2026-03-14T09:26:53.000Z",
    }),
    updatedAt: responseTimestamp.openapi({
      description: "Time the company was last changed, in ISO 8601 UTC.",
      example: "2026-11-18T10:42:00.000Z",
    }),
  })
  .openapi({
    description:
      "A company: the customer organization that people belong to, with its plan, revenue and custom attributes.",
  });
type Row = Awaited<ReturnType<typeof loadCompany>>;
/** The response shape. Without `revenue` (quills:view_revenue), the revenue reads as null. */
const toCompany = ({ customAttributes, ...row }: Row, revenue: boolean) => ({
  ...row,
  mrrCents: revenue ? row.mrrCents : null,
  memberCount: Number(row.memberCount),
  attributes: attributeList(customAttributes ?? {}),
});

const text = (max: number) => z.string().trim().max(max).nullable().optional();
const fields = {
  domain: text(255).openapi({
    description:
      "Email domain of the company, up to 255 characters after trimming. Must be unused by another company in the workspace, ignoring case (409 otherwise). On update, null clears it and omitting it keeps it.",
    example: "example.com",
  }),
  externalId: text(255).openapi({
    description:
      "ID of the company in an external system, such as a CRM, up to 255 characters after trimming. Must be unused by another company in the workspace (409 otherwise). On update, null clears it and omitting it keeps it.",
    example: "crm_48213",
  }),
  plan: text(100).openapi({
    description:
      "Free-text plan label, up to 100 characters after trimming. On update, null clears it and omitting it keeps it.",
    example: "Scale",
  }),
  mrrCents: z
    .number()
    .int()
    .min(0)
    .max(2147483647)
    .nullable()
    .optional()
    .openapi({
      description:
        "Monthly recurring revenue in cents (hundredths of the currency unit), an integer from 0 to 2147483647, so `125050` is 1,250.50. Sending this field, even as null, requires the `view_revenue` permission (403 otherwise). On update, null clears it and omitting it keeps it.",
      example: 125050,
    }),
  churnRisk: z.boolean().optional().openapi({
    description:
      "Whether the company is at risk of churning. Defaults to `false` on create; omitting it on update keeps it.",
    example: false,
  }),
  size: text(100).openapi({
    description:
      "Free-text company size, up to 100 characters after trimming. On update, null clears it and omitting it keeps it.",
    example: "51-200",
  }),
  website: text(255).openapi({
    description:
      "Website of the company, up to 255 characters after trimming; it isn't checked to be a URL. On update, null clears it and omitting it keeps it.",
    example: "https://example.com",
  }),
  industry: text(100).openapi({
    description:
      "Free-text industry, up to 100 characters after trimming. On update, null clears it and omitting it keeps it.",
    example: "Software",
  }),
  attributes: attributesInput.optional(),
};
const companyParams = z.object({
  companyId: flexibleToTypeIdSchema("company").openapi({
    description: "Company ID. Accepts the TypeID or its UUID.",
    example: "company_01m8rz8c9kfk282gerr2zmvjm7",
  }),
});
const principalParams = z.object({
  principalId: flexibleToTypeIdSchema("principal").openapi({
    description:
      "Principal ID of the customer. Accepts the TypeID or its UUID. Teammates and test customers are not found.",
    example: "principal_01m8rz8c9mfk282gfax7mg8256",
  }),
});
const notFound = { 404: "No company with this ID in the workspace" };
type CompanyId = typeof companies.$inferSelect.id;

async function loadCompany(db: Db, id: string) {
  const [row] = await db
    .select(companyFields)
    .from(companies)
    .where(eq(companies.id, id as CompanyId))
    .limit(1);
  if (!row) throw new HTTPException(404, { message: "Company not found" });
  return row;
}

/** Domain and external ID are unique per workspace; 409 before the index rejects a write. */
async function assertUnique(
  db: Db,
  values: { domain?: string | null; externalId?: string | null },
  except?: string,
) {
  const checks = [
    values.domain
      ? sql`lower(${companies.domain}) = ${values.domain.toLowerCase()}`
      : undefined,
    values.externalId ? eq(companies.externalId, values.externalId) : undefined,
  ].filter(Boolean);
  if (!checks.length) return;
  const [taken] = await db
    .select({ id: companies.id })
    .from(companies)
    .where(
      and(
        or(...checks),
        except ? ne(companies.id, except as CompanyId) : undefined,
      ),
    )
    .limit(1);
  if (taken)
    throw new HTTPException(409, {
      message: "Domain or external ID already in use",
    });
}

async function customAttributes(
  db: Db,
  current: Record<string, unknown>,
  input: Record<string, string | number | boolean | null> | undefined,
) {
  if (!input) return undefined;
  const change = await coerceAttributes(db, input, companyAttributeDefinitions);
  const next: Record<string, unknown> = { ...current, ...change.set };
  for (const key of change.remove) delete next[key];
  return next;
}

const listCompanies = defineQuillsRoute({
  method: "get",
  path: "/companies",
  operationId: "listQuillsCompanies",
  summary: "List companies",
  description:
    "Lists the workspace's companies, sorted by name and then ID, with offset paging and a total count. `search` matches the name or domain; `plan` filters by plan label. `mrrCents` is null unless the caller holds the `view_revenue` permission. Requires the `read` permission.",
  action: "read",
  callerActions: true,
  query: z.object({
    search: z.string().trim().max(200).optional().openapi({
      description:
        "Text matched anywhere in the company name or domain, ignoring case. Up to 200 characters after trimming.",
      example: "acme",
    }),
    plan: z.string().trim().max(100).optional().openapi({
      description:
        "Plan label to filter by. Matches the whole label exactly, including case. Up to 100 characters after trimming.",
      example: "Scale",
    }),
    offset: z.coerce.number().int().min(0).max(100000).default(0).openapi({
      description:
        "Number of companies to skip, from 0 to 100000. Defaults to 0. Use `nextOffset` from the previous page.",
      example: 0,
    }),
    limit: z.coerce.number().int().min(1).max(100).default(50).openapi({
      description:
        "Maximum number of companies to return, from 1 to 100. Defaults to 50.",
      example: 50,
    }),
  }),
  response: z.object({
    companies: z.array(company).openapi({
      description: "Companies on this page, sorted by name and then ID.",
    }),
    total: z.number().openapi({
      description:
        "Number of companies that match the filters, across all pages.",
      example: 134,
    }),
    nextOffset: z.number().nullable().openapi({
      description: "Offset of the next page. Null on the last page.",
      example: 50,
    }),
  }),
  responseDescription: "One page of companies",
  handler: async ({ db, query, actions }) => {
    const searchPattern = query.search
      ? `%${escapeLikePattern(query.search)}%`
      : null;
    const where = and(
      searchPattern
        ? or(
            ilike(companies.name, searchPattern),
            ilike(companies.domain, searchPattern),
          )
        : undefined,
      query.plan ? eq(companies.plan, query.plan) : undefined,
    );
    const rows = await db
      .select(companyFields)
      .from(companies)
      .where(where)
      .orderBy(asc(companies.name), asc(companies.id))
      .offset(query.offset)
      .limit(query.limit);
    const [count] = await db
      .select({ total: sql<number>`count(*)::int` })
      .from(companies)
      .where(where);
    const total = Number(count?.total ?? 0);
    return {
      companies: rows.map((row) => toCompany(row, seesRevenue(actions))),
      total,
      nextOffset:
        query.offset + rows.length < total ? query.offset + rows.length : null,
    };
  },
});

const getCompany = defineQuillsRoute({
  method: "get",
  path: "/companies/{companyId}",
  operationId: "getQuillsCompany",
  summary: "Get a company",
  description:
    "Returns one company with its member count and custom attributes. `mrrCents` is null unless the caller holds the `view_revenue` permission. Requires the `read` permission.",
  action: "read",
  callerActions: true,
  params: companyParams,
  response: company,
  responseDescription: "The company",
  errors: notFound,
  handler: async ({ db, params, actions }) =>
    toCompany(await loadCompany(db, params.companyId), seesRevenue(actions)),
});

const createCompany = defineQuillsRoute({
  method: "post",
  path: "/companies",
  operationId: "createQuillsCompany",
  summary: "Create a company",
  description:
    "Creates a company with source `manual`. Its domain and external ID must be unused in the workspace (the domain is compared ignoring case). Each key in `attributes` needs a company attribute definition, and its value is converted to the definition's type (400 otherwise). Setting `mrrCents` requires the `view_revenue` permission (403 otherwise). Records a `company.created` event. Requires the `create` permission.",
  action: "create",
  callerActions: true,
  body: z.object({
    name: z.string().trim().min(1).max(200).openapi({
      description:
        "Display name of the company, 1 to 200 characters after trimming. Names don't have to be unique.",
      example: "Acme Corp",
    }),
    ...fields,
  }),
  response: company,
  responseDescription: "The new company",
  errors: {
    409: "Another company in the workspace already has this domain (ignoring case) or external ID",
  },
  event: (_input, result) => ({
    type: "company.created",
    entityType: "company",
    entityId: result.id,
  }),
  handler: async ({ db, body, actions }) => {
    if (body.mrrCents !== undefined && !seesRevenue(actions))
      throw revenueDenied();
    await assertUnique(db, body);
    const [row] = await db
      .insert(companies)
      .values({
        name: body.name,
        domain: body.domain,
        externalId: body.externalId,
        plan: body.plan,
        mrrCents: body.mrrCents,
        churnRisk: body.churnRisk ?? false,
        size: body.size,
        website: body.website,
        industry: body.industry,
        source: "manual",
        customAttributes: await customAttributes(db, {}, body.attributes),
      })
      .returning({ id: companies.id });
    return toCompany(await loadCompany(db, row!.id), seesRevenue(actions));
  },
});

const updateCompany = defineQuillsRoute({
  method: "put",
  path: "/companies/{companyId}",
  operationId: "updateQuillsCompany",
  summary: "Update a company",
  description:
    "Changes the fields that are sent; send at least one. `attributes` merges into the stored attributes: each key needs a company attribute definition and its value is converted to the definition's type (400 otherwise), null removes that attribute, and keys not sent are kept. The domain and external ID must be unused by another company in the workspace. Sending `mrrCents` requires the `view_revenue` permission (403 otherwise); the other fields don't. Records a `company.updated` event. Requires the `update` permission.",
  action: "update",
  callerActions: true,
  params: companyParams,
  body: z
    .object({
      name: z.string().trim().min(1).max(200).optional().openapi({
        description:
          "New display name, 1 to 200 characters after trimming. Omit it to keep the current name.",
        example: "Acme Corporation",
      }),
      ...fields,
    })
    .refine((b) => Object.keys(b).length > 0, "Send at least one field"),
  response: company,
  responseDescription: "The updated company",
  errors: {
    ...notFound,
    409: "Another company in the workspace already has this domain (ignoring case) or external ID",
  },
  event: ({ params }) => ({
    type: "company.updated",
    entityType: "company",
    entityId: params.companyId,
  }),
  handler: async ({ db, params, body, actions }) => {
    if (body.mrrCents !== undefined && !seesRevenue(actions))
      throw revenueDenied();
    const current = await loadCompany(db, params.companyId);
    await assertUnique(db, body, params.companyId);
    await db
      .update(companies)
      .set({
        name: body.name,
        domain: body.domain,
        externalId: body.externalId,
        plan: body.plan,
        mrrCents: body.mrrCents,
        churnRisk: body.churnRisk,
        size: body.size,
        website: body.website,
        industry: body.industry,
        customAttributes: await customAttributes(
          db,
          current.customAttributes ?? {},
          body.attributes,
        ),
      })
      .where(eq(companies.id, params.companyId));
    return toCompany(
      await loadCompany(db, params.companyId),
      seesRevenue(actions),
    );
  },
});

const deleteCompany = defineQuillsRoute({
  method: "delete",
  path: "/companies/{companyId}",
  operationId: "deleteQuillsCompany",
  summary: "Delete a company",
  description:
    "Deletes a company for good. The people who belonged to it are kept, with no company. Records a `company.deleted` event. Requires the `delete` permission.",
  action: "delete",
  params: companyParams,
  response: z.object({
    id: z.string().openapi({
      description: "ID of the deleted company (TypeID).",
      example: "company_01m8rz8c9kfk282gerr2zmvjm7",
    }),
  }),
  responseDescription: "The deleted company",
  errors: notFound,
  event: ({ params }) => ({
    type: "company.deleted",
    entityType: "company",
    entityId: params.companyId,
  }),
  handler: async ({ db, params }) => {
    const rows = await db
      .delete(companies)
      .where(eq(companies.id, params.companyId))
      .returning({ id: companies.id });
    if (!rows.length)
      throw new HTTPException(404, { message: "Company not found" });
    return rows[0]!;
  },
});

const listMembers = defineQuillsRoute({
  method: "get",
  path: "/companies/{companyId}/members",
  operationId: "listQuillsCompanyMembers",
  summary: "List the customers of a company",
  description:
    "Lists the customers linked to a company, sorted by name and then principal ID, with offset paging. Leads are included; teammates and test customers are left out. Requires the `read` permission.",
  action: "read",
  params: companyParams,
  query: z.object({
    offset: z.coerce.number().int().min(0).max(100000).default(0).openapi({
      description:
        "Number of customers to skip, from 0 to 100000. Defaults to 0. Use `nextOffset` from the previous page.",
      example: 0,
    }),
    limit: z.coerce.number().int().min(1).max(100).default(50).openapi({
      description:
        "Maximum number of customers to return, from 1 to 100. Defaults to 50.",
      example: 50,
    }),
  }),
  response: z.object({
    items: z.array(person).openapi({
      description:
        "Customers on this page, sorted by name and then principal ID.",
    }),
    nextOffset: z.number().nullable().openapi({
      description: "Offset of the next page. Null on the last page.",
      example: 50,
    }),
  }),
  responseDescription: "One page of customers",
  errors: notFound,
  handler: async ({ db, params, query }) => {
    await loadCompany(db, params.companyId);
    const rows = await db
      .select(personColumns)
      .from(principal)
      .innerJoin(user, eq(user.id, principal.userId))
      .where(and(isCustomer, eq(principal.companyId, params.companyId)))
      .orderBy(asc(user.name), asc(principal.id))
      .offset(query.offset)
      .limit(query.limit + 1);
    return {
      items: rows.slice(0, query.limit).map(toPerson),
      nextOffset: rows.length > query.limit ? query.offset + query.limit : null,
    };
  },
});

// Test customers' threads and tickets stay out, as in database/quills/test-data.ts: a ticket is test
// when a test customer requested it or it is linked to a test customer's conversation. The outer
// company is named with its table: a bare column in a select list renders unqualified.
const activityCounts = {
  conversations: sql<number>`(select count(*)::int from ${conversations} c join ${principal} v on v.id = c.visitor_principal_id where v.company_id = ${companies}.id and v.test_owner_principal_id is null)`,
  tickets: sql<number>`(select count(*)::int from ${tickets} t where t.company_id = ${companies}.id and t.deleted_at is null
    and not exists (select 1 from ${principal} r where r.id = t.requester_principal_id and r.test_owner_principal_id is not null)
    and not exists (select 1 from ${ticketConversations} l join ${conversations} lc on lc.id = l.conversation_id join ${principal} lv on lv.id = lc.visitor_principal_id
      where l.ticket_id = t.id and lv.test_owner_principal_id is not null))`,
};

const companyActivity = defineQuillsRoute({
  method: "get",
  path: "/companies/{companyId}/activity",
  operationId: "getQuillsCompanyActivity",
  summary: "Count the conversations and tickets of a company",
  description:
    "Counts the conversations whose visitor belongs to the company and the company's tickets that aren't deleted. Test customers' conversations and tickets are left out. Requires the `read` permission.",
  action: "read",
  params: companyParams,
  response: z.object({
    conversations: z.number().openapi({
      description:
        "Number of conversations started by a visitor who belongs to the company, in any status. Test customers' conversations aren't counted.",
      example: 27,
    }),
    tickets: z.number().openapi({
      description:
        "Number of the company's tickets that aren't deleted, in any status. Tickets requested by a test customer or linked to a test customer's conversation aren't counted.",
      example: 9,
    }),
  }),
  responseDescription: "Activity counts",
  errors: notFound,
  handler: async ({ db, params }) => {
    const [row] = await db
      .select(activityCounts)
      .from(companies)
      .where(eq(companies.id, params.companyId))
      .limit(1);
    if (!row) throw new HTTPException(404, { message: "Company not found" });
    return row;
  },
});

const getPersonCompany = defineQuillsRoute({
  method: "get",
  path: "/users/{principalId}/company",
  operationId: "getQuillsUserCompany",
  summary: "Get a customer's company",
  description:
    "Returns the company a customer belongs to, or null when the customer has none. `mrrCents` is null unless the caller holds the `view_revenue` permission. Requires the `read` permission.",
  action: "read",
  callerActions: true,
  params: principalParams,
  response: z.object({
    company: company.nullable().openapi({
      description: "The customer's company. Null when the customer has none.",
    }),
  }),
  responseDescription: "The company, or null",
  errors: {
    404: "No customer with this principal ID in the workspace; teammates and test customers are not found",
  },
  handler: async ({ db, params, actions }) => {
    const { companyId } = await loadCustomer(db, params.principalId);
    return {
      company: companyId
        ? toCompany(await loadCompany(db, companyId), seesRevenue(actions))
        : null,
    };
  },
});

const setPersonCompany = defineQuillsRoute({
  method: "put",
  path: "/users/{principalId}/company",
  operationId: "setQuillsUserCompany",
  summary: "Attach a customer to a company",
  description:
    "Links a customer to a company, replacing any company the customer had. Send `companyId` to link an existing company, or `name` to link the oldest company with that name (ignoring case); when none exists, a company with that name and source `manual` is created. `size`, `website` and `industry` apply only to a company created this way. Records a `user.company_set` event (a company created here records no `company.created` event). Requires the `update` permission.",
  action: "update",
  callerActions: true,
  params: principalParams,
  body: z
    .object({
      companyId: flexibleToTypeIdSchema("company").optional().openapi({
        description:
          "ID of an existing company to link. Accepts the TypeID or its UUID. Send either this or `name`, not both.",
        example: "company_01m8rz8c9kfk282gerr2zmvjm7",
      }),
      name: z.string().trim().min(1).max(200).optional().openapi({
        description:
          "Name of the company to link, matched ignoring case; the company is created when no company has this name. 1 to 200 characters after trimming. Send either this or `companyId`, not both.",
        example: "Acme Corp",
      }),
      size: text(100).openapi({
        description:
          "Free-text size for a company that `name` creates, up to 100 characters after trimming. Ignored otherwise.",
        example: "51-200",
      }),
      website: text(255).openapi({
        description:
          "Website for a company that `name` creates, up to 255 characters after trimming. Ignored otherwise.",
        example: "https://example.com",
      }),
      industry: text(100).openapi({
        description:
          "Free-text industry for a company that `name` creates, up to 100 characters after trimming. Ignored otherwise.",
        example: "Software",
      }),
    })
    .refine(
      (b) => Boolean(b.companyId) !== Boolean(b.name),
      "Send companyId or name",
    ),
  response: company,
  responseDescription: "The customer's company",
  errors: {
    404: "No customer with this principal ID, or no company with `companyId`, in the workspace",
  },
  event: ({ params }, result) => ({
    type: "user.company_set",
    entityType: "principal",
    entityId: params.principalId,
    payload: { companyId: result.id },
  }),
  handler: async ({ db, params, body, actions }) => {
    await loadCustomer(db, params.principalId, true);
    let companyId = body.companyId;
    if (companyId) await loadCompany(db, companyId);
    else {
      const [existing] = await db
        .select({ id: companies.id })
        .from(companies)
        .where(sql`lower(${companies.name}) = ${body.name!.toLowerCase()}`)
        .orderBy(asc(companies.createdAt))
        .limit(1);
      companyId =
        existing?.id ??
        (
          await db
            .insert(companies)
            .values({
              name: body.name!,
              size: body.size,
              website: body.website,
              industry: body.industry,
              source: "manual",
            })
            .returning({ id: companies.id })
        )[0]!.id;
    }
    await db
      .update(principal)
      .set({ companyId })
      .where(eq(principal.id, params.principalId));
    return toCompany(await loadCompany(db, companyId), seesRevenue(actions));
  },
});

const removePersonCompany = defineQuillsRoute({
  method: "delete",
  path: "/users/{principalId}/company",
  operationId: "removeQuillsUserCompany",
  summary: "Detach a customer from its company",
  description:
    "Unlinks a customer from its company. The company itself is kept. Records a `user.company_removed` event, even when the customer had no company. Requires the `update` permission.",
  action: "update",
  params: principalParams,
  response: z.object({
    removed: z.boolean().openapi({
      description:
        "Whether the customer had a company before this request. `false` means nothing changed.",
      example: true,
    }),
  }),
  responseDescription: "Whether the customer had a company",
  errors: {
    404: "No customer with this principal ID in the workspace; teammates and test customers are not found",
  },
  event: ({ params }) => ({
    type: "user.company_removed",
    entityType: "principal",
    entityId: params.principalId,
  }),
  handler: async ({ db, params }) => {
    const { companyId } = await loadCustomer(db, params.principalId, true);
    await db
      .update(principal)
      .set({ companyId: null })
      .where(eq(principal.id, params.principalId));
    return { removed: Boolean(companyId) };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listCompanies)
  .openapi(...getCompany)
  .openapi(...createCompany)
  .openapi(...updateCompany)
  .openapi(...deleteCompany)
  .openapi(...listMembers)
  .openapi(...companyActivity)
  .openapi(...getPersonCompany)
  .openapi(...setPersonCompany)
  .openapi(...removePersonCompany);
