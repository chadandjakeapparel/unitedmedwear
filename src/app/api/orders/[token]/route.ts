import { handle, jsonError, readJson } from "@/lib/api";
import { addEvent, getOrderByToken, updateOrderContent } from "@/lib/orders";
import { editableStatuses } from "@/lib/order-types";
import { cleanDetails, cleanMessage, cleanRows } from "@/lib/order-validation";

type Context = { params: Promise<{ token: string }> };

// Customer changes through their private order link.
export async function PATCH(request: Request, { params }: Context) {
  return handle(async () => {
    const order = await getOrderByToken((await params).token);
    if (!order) return jsonError(404, "Order not found.");
    const body = await readJson(request);
    if (!body) return jsonError(400, "Invalid request.");

    const message = cleanMessage(body.message);
    if (message) {
      if (order.status === "cancelled") return jsonError(409, "This order is cancelled.");
      await addEvent(order.id, "customer", "customer_message", message);
      return Response.json({ ok: true });
    }

    if (!editableStatuses.includes(order.status)) {
      return jsonError(409, "This order is already in production and can't be changed online. Send us a message instead.");
    }
    const details = body.details === undefined ? null : cleanDetails(body.details);
    if (details && !details.ok) return jsonError(400, details.error);
    const rows = body.rows === undefined ? null : cleanRows(body.rows);
    if (rows && !rows.ok) return jsonError(400, rows.error);
    if (!details && !rows) return jsonError(400, "Nothing to update.");

    const changed = [
      details ? "order details" : "",
      rows ? `roster (${rows.value.length} people)` : "",
    ].filter(Boolean);
    const updated = await updateOrderContent(
      order.id,
      { details: details?.value, rows: rows?.value },
      `Customer updated the ${changed.join(" and ")}.`,
    );
    return Response.json({ ok: true, order: updated });
  });
}
