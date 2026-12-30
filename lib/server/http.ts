import "server-only";

export const fail = (error: string, status: number) => Response.json({ error }, { status });

/** Other websites cannot send JSON here without the browser asking first. */
export const isJSON = (request: Request) =>
  request.headers.get("content-type")?.startsWith("application/json") ?? false;
