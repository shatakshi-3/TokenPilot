import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getServerEnv, isDatabaseConfigured } from "@/lib/config/env";
import { DatabaseUnavailableError, type ReportsDbClient } from "@/lib/db/reports-repo";

let cachedClient: SupabaseClient | null = null;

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
      },
    );
  }

  return cachedClient as unknown as ReportsDbClient;
}
