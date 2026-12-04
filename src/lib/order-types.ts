// Order shapes and statuses shared by the order form, the customer portal
// and the admin area.

import type { OrderDetails } from "@/components/order/order-export";
import type { RosterRow } from "@/components/order/roster";

export const orderStatuses = [
  { id: "received", label: "Received", detail: "We have your order and will review it shortly." },
  { id: "reviewing", label: "In review", detail: "We're checking names, sizes and logo placement." },
  { id: "proof_sent", label: "Proof sent", detail: "A sewn proof is on its way for your approval." },
  { id: "in_production", label: "In production", detail: "Coats are being embroidered and checked against your roster." },
  { id: "shipped", label: "Shipped", detail: "Your order is on its way, bagged and labeled by name." },
  { id: "delivered", label: "Delivered", detail: "Your order has been delivered." },
  { id: "cancelled", label: "Cancelled", detail: "This order was cancelled." },
] as const;

export type OrderStatus = (typeof orderStatuses)[number]["id"];

// Customers can change their roster and details until production starts.
export const editableStatuses: OrderStatus[] = ["received", "reviewing", "proof_sent"];

export function statusInfo(status: string) {
  return orderStatuses.find((s) => s.id === status) ?? orderStatuses[0];
}

export function orderNumber(id: number) {
  return `UM-${id}`;
}

export type OrderEvent = {
  id: number;
  actor: "customer" | "admin" | "system";
  // created, status, customer_edit, customer_message, admin_message, admin_note
  type: string;
  message: string;
  createdAt: string;
};

export type StoredOrder = {
  id: number;
  token: string;
  status: OrderStatus;
  details: OrderDetails;
  rows: RosterRow[];
  createdAt: string;
  updatedAt: string;
};

// Business time zone for dates shown in the portal and admin area.
export const BUSINESS_TIME_ZONE = "America/New_York";

export function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("en-US", {
    timeZone: BUSINESS_TIME_ZONE,
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
