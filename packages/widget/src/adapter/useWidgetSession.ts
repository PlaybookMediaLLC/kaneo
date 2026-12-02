import { useRef, useState } from "react";
import { ApiError, type Api, type WidgetUserView } from "./api.js";
import type { ParentMessage } from "./bridge.js";
import type { WidgetUser } from "../core/protocol.js";

type Identity = Extract<ParentMessage, { type: "identify" }>["identity"];
export type IdentifyResult = {
  success: boolean;
  user: WidgetUser | null;
  error?: string;
  /** Claims the API received but did not apply. */
  warnings?: Array<{ code: string; field: string }>;
};

/** The API refused the token (invalid, expired, blocked, taken email). 429, 5xx and network errors are transient. */
const refused = (error: unknown) =>
  error instanceof ApiError &&
  error.status >= 400 &&
  error.status < 500 &&
  error.status !== 429;
/** The identity's signed ssoToken, or null for a logout, an anonymous or an invalid identity. */
const signedToken = (identity: Identity) =>
  identity &&
  identity !== "invalid" &&
  "ssoToken" in identity &&
  typeof identity.ssoToken === "string"
    ? identity.ssoToken
    : null;
const toUser = (user: WidgetUserView): WidgetUser => ({
  id: user.id,
  name: user.name,
  email: user.email ?? "",
  avatarUrl: user.avatarUrl,
});

/**
 * The visitor's widget session. An identified visitor gets one from the host app's signed
 * ssoToken at once; an anonymous one only when the panel first opens, because every
 * anonymous session creates a person and the API allows 10 per hour per client.
 * `onAuthChange` keeps the SDK's user in step when a later identify succeeds or is refused.
 */
export function useWidgetSession(
  api: Api,
  onAuthChange: (user: WidgetUser | null) => void,
  inline = false,
) {
  const [session, setSession] = useState<number | null>(null);
  /** Changes with every identity: the view remounts and drops the old visitor's drafts. */
  const [visitor, setVisitor] = useState(0);
  const [failed, setFailed] = useState(false);
  /** The session belongs to a visitor that the host app identified with a signed token. */
  const [identified, setIdentified] = useState(false);
  /** How the portal opens for this identified visitor, as the API offers it; null hides it. */
  const [portal, setPortal] = useState<"sign-in" | "link" | null>(null);
  const epoch = useRef(0);
  const counter = useRef(0);
  const ssoToken = useRef<string | null>(null);
  const active = useRef(false);
  const starting = useRef(false);
  /** The live anonymous session's token: identify sends it so that its activity follows the person. */
  const anonymous = useRef<string | null>(null);

  const reset = () => {
    const mine = ++epoch.current;
    api.setToken(null);
    anonymous.current = null;
    starting.current = false;
    setSession(null);
    setFailed(false);
    setIdentified(false);
    setPortal(null);
    setVisitor((value) => value + 1);
    return mine;
  };
  const begin = (
    mine: number,
    token: string,
    signed = true,
    how: "sign-in" | "link" | null = null,
  ) => {
    if (mine !== epoch.current) {
      // A logout or newer identify superseded this request: revoke the newly minted bearer server-side.
      void api.revokeSession(token);
      return;
    }
    api.setToken(token);
    anonymous.current = signed ? null : token;
    starting.current = false;
    setIdentified(signed);
    setPortal(signed ? how : null);
    setSession(++counter.current);
  };
  /** The host's signed token when it still verifies, else an anonymous session. */
  const establish = async () => {
    if (starting.current || api.hasSession()) return;
    starting.current = true;
    const mine = epoch.current;
    setFailed(false);
    try {
      if (ssoToken.current) {
        try {
          const { token, user, portal } = await api.identify(ssoToken.current);
          if (mine === epoch.current) onAuthChange(toUser(user));
          return begin(mine, token, true, portal);
        } catch (error) {
          // Only a refused token ends the identity; a transient error keeps it for a retry.
          if (!refused(error)) throw error;
          if (mine !== epoch.current) return;
          ssoToken.current = null;
          onAuthChange(null);
        }
      }
      begin(mine, await api.mintAnonymous(), false);
    } catch {
      if (mine === epoch.current) {
        starting.current = false;
        setFailed(true);
      }
    }
  };

  return {
    session,
    visitor,
    failed,
    identified,
    portal,
    establish,
    /** The panel opened: from now on the visitor needs a session. */
    activate() {
      active.current = true;
      void establish();
    },
    /** Adopts a signed email-continuation session token (#319) as the active visitor session. */
    resume(token: string) {
      active.current = true;
      const mine = ++epoch.current;
      begin(mine, token, true, null);
    },
    /**
     * The API answered 401 for `ended`: remove private data, then start again for the same
     * identity. A late 401 from an earlier session, or one during an identify, changes nothing.
     */
    expire(ended: number | null) {
      if (!api.hasSession() || ended !== counter.current) return;
      reset();
      void establish();
    },
    /** Revokes the current server bearer session and scrubs client session state. */
    async logout(clearConversationData = false): Promise<void> {
      const prevToken = api.getToken();
      ssoToken.current = null;
      active.current = !clearConversationData && inline;
      reset();
      onAuthChange(null);
      if (prevToken) await api.revokeSession(prevToken);
      if (active.current) void establish();
    },
    async identify(identity: Identity): Promise<IdentifyResult> {
      const prevToken = api.getToken();
      const previous = anonymous.current;
      const mine = reset();
      const signed = signedToken(identity);
      // Kept until the API refuses it, so the panel can retry after a transient failure.
      ssoToken.current = signed;
      if (identity === null) {
        active.current = inline;
        onAuthChange(null);
        if (prevToken) await api.revokeSession(prevToken);
        if (active.current) void establish();
        return { success: true, user: null };
      }
      // Replacing an already-identified session revokes the previous token (keeping anonymous merge intact).
      if (prevToken && !previous) void api.revokeSession(prevToken);
      if (signed) {
        // Blocks an anonymous start from the panel while the signed identify runs.
        starting.current = true;
        try {
          const { token, user, warnings, portal } = await api.identify(
            signed,
            undefined,
            previous ?? undefined,
          );
          if (mine !== epoch.current) {
            void api.revokeSession(token);
            return { success: false, user: null, error: "Superseded" };
          }
          begin(mine, token, true, portal);
          return {
            success: true,
            user: toUser(user),
            ...(warnings.length ? { warnings } : {}),
          };
        } catch (error) {
          if (mine === epoch.current) {
            if (refused(error)) ssoToken.current = null;
            starting.current = false;
            // A refused identify ends nothing: the visitor keeps the anonymous session and its activity.
            if (previous && refused(error)) begin(mine, previous, false);
            else if (active.current) void establish();
          }
          return {
            success: false,
            user: null,
            error: error instanceof Error ? error.message : "Identify failed",
          };
        }
      }
      if (active.current) void establish();
      return identity !== "invalid" && "anonymous" in identity
        ? { success: true, user: null }
        : {
            success: false,
            user: null,
            error: "The API identifies visitors only with a signed ssoToken",
          };
    },
  };
}
