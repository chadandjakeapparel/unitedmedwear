import "server-only";
import { DatabaseNotConfiguredError } from "./db";

export function jsonError(status: number, error: string, extra: Record<string, unknown> = {}) {
  return Response.json({ error, ...extra }, { status });
}

export async function readJson(request: Request) {
  try {
    return (await request.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}

// Turns a missing database into a clear 503 instead of a crash.
export async function handle(run: () => Promise<Response>) {
  try {
    return await run();
  } catch (error) {
    if (error instanceof DatabaseNotConfiguredError) {
      return jsonError(503, error.message, { code: "not_configured" });
    }
    console.error(error);
    return jsonError(500, "Something went wrong on our side. Please try again.");
  }
}
