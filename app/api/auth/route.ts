import { isAuthApiError } from "@supabase/supabase-js";
import { z } from "zod";
import { authClient } from "@/lib/server/auth";
import { fail, isJSON } from "@/lib/server/http";

const credentials = z.object({ email: z.email().max(254), password: z.string().min(1).max(200) });

/** Log in. */
export async function POST(request: Request) {
  if (!isJSON(request)) return fail("invalid", 415);
  const input = credentials.safeParse(await request.json().catch(() => null));
  if (!input.success) return fail("credentials", 401);
  const client = await authClient();
  if (!client) return fail("not-configured", 503);
  const { error } = await client.auth.signInWithPassword(input.data);
  if (!error) return Response.json({ ok: true });
  if (error.status === 429) return fail("too-many", 429);
  // The same answer whether the email or the password is wrong.
  if (isAuthApiError(error) && error.status < 500) return fail("credentials", 401);
  console.error("Login failed:", error);
  return fail("unavailable", 502);
}

/** Log out on this device. */
export async function DELETE() {
  const client = await authClient();
  await client?.auth.signOut({ scope: "local" });
  return Response.json({ ok: true });
}
