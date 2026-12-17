import type { Database } from "../../framework/define-route";
import type { Audience } from "./retrieval";
import { readConfig, DEFAULT_LOCALE } from "../../content/help-center/shared";
import { HTTPException } from "hono/http-exception";
import { openHelpCenter } from "../../content/public/help-center/visibility";
export async function articleLocale(db: Database, audience: Audience) {
  if (audience === "team")
    return (await readConfig(db)).locales.default || DEFAULT_LOCALE;
  try {
    const visitor = { principalId: null, customerId: null, account: null };
    return (
      await openHelpCenter(db, visitor, "portal", undefined, {
        anonymous: true,
      })
    ).locale;
  } catch (error) {
    if (
      error instanceof HTTPException &&
      (error.status === 403 || error.status === 404)
    )
      return null;
    throw error;
  }
}
