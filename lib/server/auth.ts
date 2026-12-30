import "server-only";
import { createServerClient } from "@supabase/ssr";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { cookies, headers } from "next/headers";
import { SESSION_COOKIE } from "@/lib/session";

/**
 * Acts as the visitor, with the session in cookies that page scripts cannot read.
 * Only for logging in and out: records go through lib/server/supabase.ts.
 */
export async function authClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return null;
  const store = await cookies();
  const https = (await headers()).get("x-forwarded-proto") === "https";
  return createServerClient(url, key, {
    cookieOptions: { name: SESSION_COOKIE, httpOnly: true, secure: https, sameSite: "lax", path: "/" },
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => list.forEach(({ name, value, options }) => store.set(name, value, options)),
    },
  });
}

export type AuthClient = NonNullable<Awaited<ReturnType<typeof authClient>>>;

/** The logged-in user's email, confirmed with Supabase. Throws if Supabase is unreachable. */
export async function currentUser(auth: AuthClient): Promise<string | null> {
  const { data, error } = await auth.auth.getUser();
  if (error && (isAuthRetryableFetchError(error) || (error.status ?? 0) >= 500)) throw error;
  return data.user?.email ?? null;
}
