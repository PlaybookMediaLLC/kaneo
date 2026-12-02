import { settings } from "../../database/quills/schema/auth";
import { fixture, type ContractEnv } from "../framework/contract";
import { uploads } from "./seed.fixture";

function brandingFixture(
  purpose: "logo" | "favicon" | "header_logo" | "widget_icon",
  column: "logoKey" | "faviconKey" | "headerLogoKey" | "widgetIconKey",
) {
  return fixture({
    seed: async (env: ContractEnv) => {
      const keys = await uploads(env, purpose);
      await Promise.all(
        [env.a, env.b].map((workspaceId) =>
          env.scoped(workspaceId, (db) =>
            db
              .update(settings)
              .set({ [column]: workspaceId === env.a ? keys.a : keys.b }),
          ),
        ),
      );
      return keys;
    },
    valid: () => ({ query: { v: "test" } }),
    hidden: (keys) => [keys.a, keys.b],
  });
}

export const getQuillsBrandingLogo = brandingFixture("logo", "logoKey");
export const getQuillsBrandingFavicon = brandingFixture(
  "favicon",
  "faviconKey",
);
export const getQuillsBrandingHeaderLogo = brandingFixture(
  "header_logo",
  "headerLogoKey",
);
export const getQuillsWidgetLauncherIcon = brandingFixture(
  "widget_icon",
  "widgetIconKey",
);
