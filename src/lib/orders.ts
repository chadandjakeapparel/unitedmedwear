import "server-only";
import { randomBytes } from "node:crypto";
import type { OrderDetails } from "@/components/order/order-export";
import type { RosterRow } from "@/components/order/roster";
import { db } from "./db";
import {
  orderStatuses,
  type OrderEvent,
  type OrderStatus,
  type StoredOrder,
} from "./order-types";

type OrderRecord = {
  id: number;
  token: string;
  status: OrderStatus;
  details: OrderDetails;
  rows: RosterRow[];
  created_at: Date;
  updated_at: Date;
};

type EventRecord = {
  id: number;
  actor: OrderEvent["actor"];
  type: string;
  message: string;
  created_at: Date;
};

function toOrder(record: OrderRecord): StoredOrder {
  return {
    id: record.id,
    token: record.token,
    status: record.status,
    details: record.details,
    rows: record.rows,
    createdAt: record.created_at.toISOString(),
    updatedAt: record.updated_at.toISOString(),
  };
}

function toEvent(record: EventRecord): OrderEvent {
  return {
    id: record.id,
    actor: record.actor,
    type: record.type,
    message: record.message,
    createdAt: record.created_at.toISOString(),
  };
}

export function isOrderStatus(value: unknown): value is OrderStatus {
  return orderStatuses.some((status) => status.id === value);
}

export async function createOrder(details: OrderDetails, rows: RosterRow[]) {
  const sql = await db();
  const token = randomBytes(24).toString("base64url");
  return sql.begin(async (tx) => {
    const [record] = await tx<OrderRecord[]>`
      insert into orders (token, details, rows)
      values (${token}, ${tx.json(details)}, ${tx.json(rows)})
      returning *
    `;
    await tx`
      insert into order_events (order_id, actor, type, message)
      values (${record.id}, 'customer', 'created', ${`Order submitted with ${rows.length} people.`})
    `;
    return toOrder(record);
  });
}

export async function getOrderByToken(token: string) {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null;
  const sql = await db();
  const [record] = await sql<OrderRecord[]>`select * from orders where token = ${token}`;
  return record ? toOrder(record) : null;
}

export async function getOrderById(id: number) {
  if (!Number.isInteger(id)) return null;
  const sql = await db();
  const [record] = await sql<OrderRecord[]>`select * from orders where id = ${id}`;
  return record ? toOrder(record) : null;
}

// Customers never see internal admin notes.
export async function getEvents(orderId: number, { includeInternal = false } = {}) {
  const sql = await db();
  const records = includeInternal
    ? await sql<EventRecord[]>`
        select * from order_events where order_id = ${orderId} order by created_at, id
      `
    : await sql<EventRecord[]>`
        select * from order_events
        where order_id = ${orderId} and type <> 'admin_note'
        order by created_at, id
      `;
  return records.map(toEvent);
}

export async function updateOrderContent(
  id: number,
  changes: { details?: OrderDetails; rows?: RosterRow[] },
  summary: string,
) {
  const sql = await db();
  return sql.begin(async (tx) => {
    const [record] = await tx<OrderRecord[]>`
      update orders set
        details = coalesce(${changes.details ? tx.json(changes.details) : null}::jsonb, details),
        rows = coalesce(${changes.rows ? tx.json(changes.rows) : null}::jsonb, rows),
        updated_at = now()
      where id = ${id}
      returning *
    `;
    await tx`
      insert into order_events (order_id, actor, type, message)
      values (${id}, 'customer', 'customer_edit', ${summary})
    `;
    return toOrder(record);
  });
}

export async function addEvent(
  orderId: number,
  actor: OrderEvent["actor"],
  type: string,
  message: string,
) {
  const sql = await db();
  await sql.begin(async (tx) => {
    await tx`
      insert into order_events (order_id, actor, type, message)
      values (${orderId}, ${actor}, ${type}, ${message})
    `;
    await tx`update orders set updated_at = now() where id = ${orderId}`;
  });
}

export async function setStatus(orderId: number, status: OrderStatus, label: string) {
  const sql = await db();
  await sql.begin(async (tx) => {
    await tx`update orders set status = ${status}, updated_at = now() where id = ${orderId}`;
    await tx`
      insert into order_events (order_id, actor, type, message)
      values (${orderId}, 'admin', 'status', ${`Status changed to ${label}.`})
    `;
  });
}

export type OrderListItem = {
  id: number;
  status: OrderStatus;
  organization: string;
  department: string;
  contactName: string;
  contactEmail: string;
  neededBy: string;
  people: number;
  garments: number;
  createdAt: string;
  updatedAt: string;
  lastCustomerActivity: string | null;
  // The customer acted last (new order, edit or message) and nobody has replied.
  awaitingReply: boolean;
};

export async function listOrders({ status, search }: { status?: string; search?: string }) {
  const sql = await db();
  const pattern = search ? `%${search.replace(/[\\%_]/g, (c) => `\\${c}`)}%` : null;
  const numberMatch = search?.match(/^(?:um-?)?(\d+)$/i);
  const records = await sql<
    (OrderRecord & {
      people: number;
      garments: number;
      last_customer: Date | null;
      last_actor: string | null;
    })[]
  >`
    select o.*,
      jsonb_array_length(o.rows) as people,
      (select coalesce(sum((r->>'qty')::int), 0) from jsonb_array_elements(o.rows) r)::int as garments,
      (select max(e.created_at) from order_events e
        where e.order_id = o.id and e.actor = 'customer') as last_customer,
      (select e.actor from order_events e
        where e.order_id = o.id order by e.created_at desc, e.id desc limit 1) as last_actor
    from orders o
    where (${status ?? null}::text is null or o.status = ${status ?? null})
      and (
        ${pattern}::text is null
        or o.details->>'organization' ilike ${pattern}
        or o.details->>'department' ilike ${pattern}
        or o.details->>'contactName' ilike ${pattern}
        or o.details->>'contactEmail' ilike ${pattern}
        or o.id = ${numberMatch ? Number(numberMatch[1]) : -1}
      )
    order by o.created_at desc
    limit 500
  `;
  return records.map(
    (record): OrderListItem => ({
      id: record.id,
      status: record.status,
      organization: record.details.organization,
      department: record.details.department,
      contactName: record.details.contactName,
      contactEmail: record.details.contactEmail,
      neededBy: record.details.neededBy,
      people: record.people,
      garments: record.garments,
      createdAt: record.created_at.toISOString(),
      updatedAt: record.updated_at.toISOString(),
      lastCustomerActivity: record.last_customer?.toISOString() ?? null,
      awaitingReply: record.last_actor === "customer",
    }),
  );
}

export async function statusCounts() {
  const sql = await db();
  const records = await sql<{ status: string; count: number }[]>`
    select status, count(*)::int as count from orders group by status
  `;
  return Object.fromEntries(records.map((r) => [r.status, r.count])) as Record<string, number>;
}
