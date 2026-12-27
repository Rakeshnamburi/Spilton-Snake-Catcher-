// NEXT_PUBLIC_API_PROXY=true makes the browser call this same origin (/api/...)
// and lets the Next.js server forward it to the API, so there is no CORS at all
// and the session cookie stays first-party.
const PROXY_MODE = process.env.NEXT_PUBLIC_API_PROXY === "true";
export const API_URL = PROXY_MODE ? "" : (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000");

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code = "request_failed",
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

function readCookie(name: string) {
  if (typeof document === "undefined") return undefined;
  const prefix = `${encodeURIComponent(name)}=`;
  const value = document.cookie.split("; ").find((item) => item.startsWith(prefix));
  return value ? decodeURIComponent(value.slice(prefix.length)) : undefined;
}

const CSRF_STORAGE_KEY = "spilton_csrf_token";

/**
 * The CSRF token for the current session.
 *
 * Same host: the API sets a readable `spilton_csrf` cookie and we read it.
 * Different hosts (website on Vercel/Netlify, API on Render): JavaScript cannot
 * read another host's cookie, so we keep the token the API returned in the
 * response body and send that instead. The server accepts either.
 */
function readCsrfToken() {
  const fromCookie = readCookie("spilton_csrf");
  if (fromCookie) return fromCookie;
  if (typeof window === "undefined") return undefined;
  try {
    return window.localStorage.getItem(CSRF_STORAGE_KEY) ?? undefined;
  } catch {
    return undefined;
  }
}

export function rememberCsrfToken(token: unknown) {
  if (typeof token !== "string" || !token || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CSRF_STORAGE_KEY, token);
  } catch {
    /* storage disabled - the cookie path still works same-host */
  }
}

function isUnsafe(method: string) {
  return !["GET", "HEAD", "OPTIONS"].includes(method.toUpperCase());
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = init.method ?? "GET";
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const csrf = readCsrfToken();
  if (isUnsafe(method) && csrf && !headers.has("X-CSRF-Token")) {
    headers.set("X-CSRF-Token", csrf);
  }
  // On a free host the API sleeps after 15 minutes idle and the first request
  // gets a gateway error with no CORS headers, so the browser reports a bare
  // "Failed to fetch". Wait for it to wake and try again before giving up.
  const wakeWaits = [4000, 9000, 16000];
  let response: Response | null = null;
  let lastError: unknown = null;
  for (let attempt = 0; attempt <= wakeWaits.length; attempt += 1) {
    try {
      response = await fetch(`${API_URL}${path}`, {
        ...init,
        method,
        credentials: "include",
        headers,
      });
      lastError = null;
      break;
    } catch (error) {
      lastError = error;
      if (attempt === wakeWaits.length) break;
      await new Promise((resolve) => setTimeout(resolve, wakeWaits[attempt]));
    }
  }
  if (!response) {
    // The browser throws a bare TypeError ("Failed to fetch") when the API is
    // not reachable at all — wrong URL, server down, or a crashed backend.
    // Surface an actionable message instead of the opaque native one.
    throw new ApiError(
      `Cannot reach the SPILTON API at ${API_URL}. It may still be waking up — wait a minute and try again. (${String(lastError ?? "")})`,
      0,
      "NETWORK_ERROR",
    );
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null) as
      | {detail?: string; error?: {code?: string; message?: string; details?: unknown}}
      | null;
    const message = body?.error?.message ?? body?.detail ?? `Request failed (${response.status})`;
    throw new ApiError(message, response.status, body?.error?.code, body?.error?.details);
  }
  if (response.status === 204) return undefined as T;
  const payload = (await response.json()) as T;
  // Sign-in responses carry the CSRF token so a cross-host client can store it.
  rememberCsrfToken((payload as {csrf_token?: unknown} | null)?.csrf_token);
  return payload;
}

export function mediaUrl(path: string) {
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_URL}${path.startsWith("/") ? path : `/${path}`}`;
}
