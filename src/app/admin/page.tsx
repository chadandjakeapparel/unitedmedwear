import Link from "next/link";
import { SetupNotice } from "@/components/admin/setup-notice";
import { StatusPill } from "@/components/portal/order-timeline";
import { requireAdmin } from "@/lib/admin-auth";
import { isDatabaseConfigured } from "@/lib/db";
import { isOrderStatus, listOrders, statusCounts } from "@/lib/orders";
import { formatDateTime, orderNumber, orderStatuses } from "@/lib/order-types";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ status?: string; q?: string; filter?: string }> };

function filterHref(params: { status?: string; q?: string; filter?: string }) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) search.set(key, value);
  const query = search.toString();
  return query ? `/admin?${query}` : "/admin";
}

export default async function AdminDashboard({ searchParams }: Props) {
  await requireAdmin();
  if (!isDatabaseConfigured()) return <SetupNotice database={false} password />;

  const params = await searchParams;
  const status = isOrderStatus(params.status) ? params.status : undefined;
  const q = params.q?.trim().slice(0, 100) || undefined;
  const replyOnly = params.filter === "reply";
  const [allOrders, counts] = await Promise.all([listOrders({ status, search: q }), statusCounts()]);
  const orders = replyOnly ? allOrders.filter((o) => o.awaitingReply) : allOrders;
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
  const awaiting = allOrders.filter((o) => o.awaitingReply).length;
  const open = total - (counts.delivered ?? 0) - (counts.cancelled ?? 0);

  return (
    <div className="admin-dashboard">
      <div className="admin-title-row">
        <div>
          <p className="eyebrow mono">Group orders</p>
          <h1 className="order-title admin-title">Submissions</h1>
        </div>
        <dl className="admin-stats">
          <div><dt>Open orders</dt><dd>{open}</dd></div>
          <div><dt>Need a reply</dt><dd className={awaiting ? "is-alert" : ""}>{awaiting}</dd></div>
          <div><dt>All time</dt><dd>{total}</dd></div>
        </dl>
      </div>

      <div className="admin-filters">
        <nav aria-label="Filter by status" className="admin-tabs">
          <Link aria-current={!status && !replyOnly ? "page" : undefined} href={filterHref({ q })}>
            All <span className="mono">{total}</span>
          </Link>
          <Link aria-current={replyOnly ? "page" : undefined} href={filterHref({ q, status, filter: "reply" })}>
            Needs reply <span className="mono">{awaiting}</span>
          </Link>
          {orderStatuses.map((s) => (
            <Link
              aria-current={status === s.id && !replyOnly ? "page" : undefined}
              href={filterHref({ q, status: s.id })}
              key={s.id}
            >
              {s.label} <span className="mono">{counts[s.id] ?? 0}</span>
            </Link>
          ))}
        </nav>
        <form action="/admin" className="admin-search" role="search">
          {status ? <input name="status" type="hidden" value={status} /> : null}
          <label className="field">
            <span className="visually-hidden">Search orders</span>
            <input defaultValue={q} name="q" placeholder="Search organization, contact, email or UM-number" type="search" />
          </label>
          <button className="button button-small" type="submit">Search</button>
        </form>
      </div>

      {orders.length ? (
        <div className="table-scroll admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Organization</th>
                <th>Contact</th>
                <th className="num">People</th>
                <th className="num">Garments</th>
                <th>Needed by</th>
                <th>Status</th>
                <th>Last update</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr className={order.awaitingReply ? "is-awaiting" : ""} key={order.id}>
                  <td>
                    <Link className="admin-order-link mono" href={`/admin/orders/${order.id}`}>
                      {orderNumber(order.id)}
                    </Link>
                    {order.awaitingReply ? <span className="admin-dot" title="Customer is waiting on a reply">New</span> : null}
                  </td>
                  <td>
                    <strong>{order.organization}</strong>
                    {order.department ? <span className="admin-sub">{order.department}</span> : null}
                  </td>
                  <td>
                    {order.contactName}
                    <span className="admin-sub">{order.contactEmail}</span>
                  </td>
                  <td className="num">{order.people}</td>
                  <td className="num">{order.garments}</td>
                  <td>{order.neededBy || "—"}</td>
                  <td><StatusPill status={order.status} /></td>
                  <td className="admin-when">{formatDateTime(order.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="admin-empty">
          {total ? "No orders match this filter." : "No orders yet. Submissions from the group order form will appear here."}
        </p>
      )}
    </div>
  );
}
