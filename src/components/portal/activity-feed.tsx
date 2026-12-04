import { formatDateTime, type OrderEvent } from "@/lib/order-types";

const labels: Record<string, string> = {
  created: "Order submitted",
  status: "Status update",
  customer_edit: "Order changed",
  customer_message: "Message",
  admin_message: "Message",
  admin_note: "Internal note",
};

// Messages and changes, oldest first. `viewer` decides whose side "You" is.
export function ActivityFeed({
  events,
  viewer,
  customerName,
}: {
  events: OrderEvent[];
  viewer: "customer" | "admin";
  customerName: string;
}) {
  if (!events.length) return <p className="order-card-hint">No activity yet.</p>;
  return (
    <ol className="activity">
      {events.map((event) => {
        const mine = event.actor === viewer;
        const who =
          event.actor === "customer"
            ? mine ? "You" : customerName || "Customer"
            : mine ? "You" : "United Medwear";
        const isMessage = event.type.endsWith("_message") || event.type === "admin_note";
        return (
          <li
            className={`activity-item${isMessage ? " is-message" : ""}${mine ? " is-mine" : ""}${event.type === "admin_note" ? " is-note" : ""}`}
            key={event.id}
          >
            <p className="activity-meta mono">
              <span>{labels[event.type] ?? "Update"}</span>
              <span>
                {who} · {formatDateTime(event.createdAt)}
              </span>
            </p>
            <p className="activity-body">{event.message}</p>
          </li>
        );
      })}
    </ol>
  );
}
