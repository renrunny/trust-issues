/**
 * Environment variables, read in one place.
 *
 * Several spellings are accepted so the app works whether the variables were
 * typed by hand, copied from the Supabase dashboard, or injected by the
 * Supabase integration in the Vercel Marketplace.
 */

function first(...names: string[]): string | undefined {
  for (const name of names) {
    const value = process.env[name]?.trim();
    if (value) return value;
  }
  return undefined;
}

export interface SupabaseEnv {
  url: string;
  /** Server-only key that bypasses row level security. Never sent to browsers. */
  secretKey: string;
  /** Browser-safe key, used only to listen for "something changed" pings. */
  publicKey: string | undefined;
}

export function supabaseEnv(): SupabaseEnv | null {
  const url = first("SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL");
  const secretKey = first("SUPABASE_SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !secretKey) return null;
  const publicKey = first(
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    "SUPABASE_PUBLISHABLE_KEY",
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "SUPABASE_ANON_KEY",
  );
  return { url: url.replace(/\/+$/, ""), secretKey, publicKey };
}

/**
 * The in-memory store keeps rooms inside one Node process. That is perfect for
 * `npm run dev` and useless on Vercel, where every request may land on a
 * different instance. It is therefore only allowed outside production, or when
 * explicitly switched on (the end-to-end tests do this).
 */
export function memoryStoreAllowed(): boolean {
  if (process.env.TI_ALLOW_MEMORY_STORE === "1") return true;
  return process.env.NODE_ENV !== "production";
}

export function cronSecret(): string | undefined {
  return first("CRON_SECRET");
}

/**
 * Rate limits can be switched off for local development and automated tests,
 * where one machine legitimately creates dozens of rooms a minute. The switch
 * is ignored in production.
 */
export function rateLimitsDisabled(): boolean {
  return process.env.NODE_ENV !== "production" && process.env.TI_DISABLE_RATE_LIMITS === "1";
}

/**
 * The address players should be sent to, when the server knows better than the
 * host's browser does.
 *
 * On Vercel, the long generated addresses (the ones with the team name in
 * them) sit behind a Vercel login, while the project's production domain is
 * public. If the host happens to open the game on a generated address, the QR
 * code must still point phones at the public one. Set TI_PUBLIC_URL to force a
 * specific address, for example a custom domain.
 */
export function publicOrigin(): string | null {
  const forced = first("TI_PUBLIC_URL", "NEXT_PUBLIC_SITE_URL");
  if (forced) return (/^https?:\/\//.test(forced) ? forced : `https://${forced}`).replace(/\/+$/, "");
  const production = first("VERCEL_PROJECT_PRODUCTION_URL");
  if (process.env.VERCEL_ENV === "production" && production) return `https://${production}`;
  return null;
}
