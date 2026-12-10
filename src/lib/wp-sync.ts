/**
 * Non-blocking bridge from ikan2 (app.ikanhealth.in) to wp-admin (ikanhealth.in).
 * Mirrors auth, contact, and user_state updates into WordPress (Fluent Forms,
 * FluentCRM, and wp_ikan_* tables) without ever blocking offline-first UX.
 */

const WP_INGEST_URL = "https://ikanhealth.in/wp-json/ikan/v1/ingest";

export function deviceMeta() {
  if (typeof window === "undefined") return {};
  let time_zone = "Asia/Kolkata";
  try {
    time_zone = Intl.DateTimeFormat().resolvedOptions().timeZone || time_zone;
  } catch {
    /* ignore */
  }
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  const isCapacitor =
    typeof (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor
      ?.isNativePlatform === "function" &&
    Boolean(
      (
        window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }
      ).Capacitor?.isNativePlatform?.(),
    );
  const platform = isCapacitor
    ? "android"
    : typeof window.matchMedia === "function" &&
        window.matchMedia("(display-mode: standalone)").matches
      ? "pwa"
      : "web";
  return { time_zone, user_agent: ua, platform };
}

/**
 * Anything about an account (sign-in, saved data) must carry that account's access token: the
 * website checks it with Supabase and only writes data for that account. Only the public forms
 * (contact, newsletter, forgot password) are accepted without one, and those are rate-limited.
 */
export function postToWpAdmin(payload: Record<string, unknown>, token?: string | null): void {
  if (typeof fetch === "undefined") return;
  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (token) headers["Authorization"] = `Bearer ${token}`;
    void fetch(WP_INGEST_URL, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {
      /* wp-admin sync is best-effort and must not block offline-first flows */
    });
  } catch {
    /* ignore */
  }
}
