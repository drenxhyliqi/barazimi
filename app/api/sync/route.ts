import { database, readState, writeChanges, type Database } from "@/lib/server/supabase";
import { syncSchema } from "@/lib/validations";

const fail = (error: string, status: number) => Response.json({ error }, { status });

/**
 * There is no login yet, so this only answers on the computer running the app.
 * TODO: when the login page exists, replace this check with a session check.
 */
function isLocal(request: Request): boolean {
  const host = (request.headers.get("host") ?? "").replace(/:\d+$/, "");
  return ["localhost", "127.0.0.1", "[::1]"].includes(host);
}

async function handle(request: Request, action: (db: Database) => Promise<Response>) {
  if (!isLocal(request)) return fail("login-required", 403);
  const db = database();
  if (!db) return fail("not-configured", 503);
  try {
    return await action(db);
  } catch (error) {
    console.error("Supabase sync failed:", error);
    return fail("database", 502);
  }
}

export async function GET(request: Request) {
  return handle(request, async (db) => Response.json(await readState(db)));
}

export async function POST(request: Request) {
  // Other websites cannot send JSON here without the browser asking first.
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return fail("invalid", 415);
  }
  return handle(request, async (db) => {
    const changes = syncSchema.safeParse(await request.json().catch(() => null));
    if (!changes.success) return fail("invalid", 400);
    await writeChanges(db, changes.data);
    return Response.json({ ok: true });
  });
}
