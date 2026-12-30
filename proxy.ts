import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/session";

/**
 * Sends visitors without a session to the login page. This only looks for the
 * cookie, so the app still opens when Supabase is unreachable. The pages hold no
 * data: the real check is in the API routes (see currentUser).
 */
export function proxy(request: NextRequest) {
  // Without a database there is nobody to log in as; the app works in the browser alone.
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SECRET_KEY) return NextResponse.next();
  if (request.cookies.getAll().some(({ name }) => name.startsWith(SESSION_COOKIE))) {
    return NextResponse.next();
  }
  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = {
  matcher: ["/((?!api|login|_next/static|_next/image|.*\\..*).*)"],
};
