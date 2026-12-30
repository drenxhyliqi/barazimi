import { authClient, currentUser } from "@/lib/server/auth";
import { fail, isJSON } from "@/lib/server/http";
import { database, readState, writeChanges, type Database } from "@/lib/server/supabase";
import { syncSchema } from "@/lib/validations";

/** Every request needs a logged-in user: the database key itself has no limits. */
async function handle(action: (db: Database, user: string) => Promise<Response>) {
  const auth = await authClient();
  const db = database();
  if (!auth || !db) return fail("not-configured", 503);
  try {
    const user = await currentUser(auth);
    if (!user) return fail("login-required", 401);
    return await action(db, user);
  } catch (error) {
    console.error("Supabase sync failed:", error);
    return fail("database", 502);
  }
}

const everything = async (db: Database, user: string) =>
  Response.json({ ...(await readState(db)), user }, { headers: { "Cache-Control": "no-store" } });

export async function GET() {
  return handle(everything);
}

/** Saves the changes and answers with everything, now including them. */
export async function POST(request: Request) {
  if (!isJSON(request)) return fail("invalid", 415);
  return handle(async (db, user) => {
    const changes = syncSchema.safeParse(await request.json().catch(() => null));
    if (!changes.success) return fail("invalid", 400);
    await writeChanges(db, changes.data, user);
    return everything(db, user);
  });
}
