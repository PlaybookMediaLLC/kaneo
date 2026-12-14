export type Audience = "public" | "portal" | "signed-in" | "teammate";

export type Viewer = { kind: "anonymous" } | { kind: "user"; id: string };

export interface PortalBranding {
  logoUrl: string | null;
  faviconUrl?: string | null;
  headerLogoUrl?: string | null;
  showPoweredBy?: boolean;
  theme: {
    themeMode: "light" | "dark" | "user";
    light: Record<string, string>;
    dark: Record<string, string>;
  };
  headerDisplayMode: "logo_and_name" | "logo_only" | "custom_logo";
  headerDisplayName: string | null;
}

export type PortalProblemKind =
  | "authRequired"
  | "noAccess"
  | "notFound"
  | "gone"
  | "conflict"
  | "invalid"
  | "rateLimited"
  | "failed";

export interface PortalProblem {
  kind: PortalProblemKind;
  retryAt?: number;
  /** Safe structured API message surfaced only on teammate admin 400/409 responses. */
  detail?: string;
  /**
   * A field issue carries its own text only when the client wrote it; the API's text is English,
   * so an API issue keeps zod's code and bounds and the form translates from them.
   */
  issues?: Array<{
    path: string;
    message?: string;
    code?: string;
    origin?: string;
    minimum?: number;
    maximum?: number;
  }>;
}

export interface PageMeta {
  id: string;
  feature: string;
  route: string;
  audience: Audience | "development";
  mailLinked: boolean;
  token: "none" | "query" | "fragment";
  operations: string[];
  states: string[];
}
