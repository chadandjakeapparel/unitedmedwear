import { checkPassword, isAdminConfigured, startSession } from "@/lib/admin-auth";
import { jsonError, readJson } from "@/lib/api";

export async function POST(request: Request) {
  if (!isAdminConfigured()) {
    return jsonError(503, "Admin access isn't set up yet. Add ADMIN_PASSWORD to the Vercel project.");
  }
  const body = await readJson(request);
  const password = typeof body?.password === "string" ? body.password : "";
  if (!checkPassword(password)) {
    // Slow down repeated guesses.
    await new Promise((resolve) => setTimeout(resolve, 800));
    return jsonError(401, "That password isn't right.");
  }
  await startSession();
  return Response.json({ ok: true });
}
