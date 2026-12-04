import { handle, jsonError, readJson } from "@/lib/api";
import { createOrder } from "@/lib/orders";
import { cleanDetails, cleanRows } from "@/lib/order-validation";

export async function POST(request: Request) {
  return handle(async () => {
    const body = await readJson(request);
    if (!body) return jsonError(400, "Invalid request.");
    // Honeypot field: people never see it, form-filling bots do.
    if (body.website) return Response.json({ ok: true });

    const details = cleanDetails(body.details);
    if (!details.ok) return jsonError(400, details.error);
    const rows = cleanRows(body.rows);
    if (!rows.ok) return jsonError(400, rows.error);

    const order = await createOrder(details.value, rows.value);
    return Response.json({ ok: true, id: order.id, token: order.token }, { status: 201 });
  });
}
