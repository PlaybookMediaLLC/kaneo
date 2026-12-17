const lockName = "auth:session-cookie";
let local = Promise.resolve();

// Better Auth retires the old session before the rotating response reaches the
// browser. A 4001 socket close can trigger a read in any tab during that gap.
// Reading with the retired cookie would clear the new cookie on response.
export function fetchWithSessionRotation(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const path = new URL(
    input instanceof Request ? input.url : input,
    location.href,
  ).pathname;
  const rotating =
    path.endsWith("/two-factor/verify-totp") ||
    path.endsWith("/two-factor/disable");
  if (!rotating && !path.endsWith("/get-session")) return fetch(input, init);
  const request = () => fetch(input, init);
  if (navigator.locks) {
    return navigator.locks.request(
      lockName,
      { mode: rotating ? "exclusive" : "shared" },
      request,
    );
  }
  // Non-secure self-hosted contexts may lack the cross-tab Web Locks API.
  const response = local.then(() => withoutWebLocks(rotating, request));
  local = response.then(
    () => undefined,
    () => undefined,
  );
  return response;
}

// On HTTP a different tab may still receive the socket close. Share only an
// expiry, so a closed tab cannot hold session reads indefinitely.
async function withoutWebLocks(
  rotating: boolean,
  request: () => Promise<Response>,
) {
  const deadline = Date.now() + 10_000;
  try {
    while (
      Date.now() < Math.min(deadline, Number(localStorage.getItem(lockName)))
    ) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    if (rotating) localStorage.setItem(lockName, String(deadline));
  } catch {
    // Storage is optional. The local queue still protects this tab.
    return request();
  }
  try {
    return await request();
  } finally {
    if (rotating) clearMarker(deadline);
  }
}

function clearMarker(deadline: number) {
  try {
    if (localStorage.getItem(lockName) === String(deadline))
      localStorage.removeItem(lockName);
  } catch {
    // Storage was disabled during the request. The marker expires on its own.
    return;
  }
}
