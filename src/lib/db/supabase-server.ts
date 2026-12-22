import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getServerEnv, isDatabaseConfigured } from "@/lib/config/env";
import { DatabaseUnavailableError, type ReportsDbClient } from "@/lib/db/reports-repo";

export const SUPABASE_TIMEOUT_MS = 6_000;

let cachedClient: SupabaseClient | null = null;

/**
 * Bounded fetch wrapper so paused Supabase Free wake-ups or network stalls
 * fail fast to safe 503 database_unavailable responses instead of hanging.
 */
export function createTimeoutFetch(
  timeoutMs = SUPABASE_TIMEOUT_MS,
  baseFetch: typeof fetch = fetch,
): typeof fetch {
  return (input, init) => {
    const timeoutSignal = AbortSignal.timeout(timeoutMs);
    const signal = init?.signal
      ? AbortSignal.any([init.signal, timeoutSignal])
      : timeoutSignal;
    return baseFetch(input, { ...init, signal });
  };
}

/**
 * Server-only Supabase client using SUPABASE_SERVICE_ROLE_KEY.
 *
 * SECURITY RULE:
 * Service role bypasses PostgreSQL RLS. Always enforce authorization,
 * ownership token verification, CSRF checks, feature flags, and Zod
 * validation in server handlers & repository methods before querying.
 */
export function getSupabaseServerClient(): ReportsDbClient {
  const env = getServerEnv();
  if (!isDatabaseConfigured(env)) {
    throw new DatabaseUnavailableError("Supabase credentials are not configured.");
  }

  if (!cachedClient) {
    cachedClient = createClient(
      env.NEXT_PUBLIC_SUPABASE_URL!,
      env.SUPABASE_SERVICE_ROLE_KEY!,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
          detectSessionInUrl: false,
        },
        global: {
          fetch: createTimeoutFetch(SUPABASE_TIMEOUT_MS),
        },
      },
    );
  }

  return cachedClient as unknown as ReportsDbClient;
}
