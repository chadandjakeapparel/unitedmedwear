import { isAdmin } from "@/lib/admin-auth";
import { handle, jsonError, readJson } from "@/lib/api";
import { addEvent, getOrderById, isOrderStatus, setStatus } from "@/lib/orders";
import { statusInfo } from "@/lib/order-types";
import { cleanMessage } from "@/lib/order-validation";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Context) {
  if (!(await isAdmin())) return jsonError(401, "Please sign in again.");
  return handle(async () => {
    const order = await getOrderById(Number((await params).id));
    if (!order) return jsonError(404, "Order not found.");
    const body = await readJson(request);
    if (!body) return jsonError(400, "Invalid request.");

    if (body.status !== undefined) {
      if (!isOrderStatus(body.status)) return jsonError(400, "Unknown status.");
      if (body.status !== order.status) {
        await setStatus(order.id, body.status, statusInfo(body.status).label);
      }
    }
    const message = cleanMessage(body.message);
    if (message) {
      // Notes stay internal; messages show on the customer's order page.
      await addEvent(order.id, "admin", body.internal ? "admin_note" : "admin_message", message);
    }
    return Response.json({ ok: true });
  });
}
