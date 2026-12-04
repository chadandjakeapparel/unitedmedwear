import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyCustomerLink } from "@/components/admin/copy-link";
import { SetupNotice } from "@/components/admin/setup-notice";
import { StatusControl } from "@/components/admin/status-control";
import { styleLabel, sizeSummary } from "@/components/order/order-export";
import { ActivityFeed } from "@/components/portal/activity-feed";
import { DownloadOrderButton } from "@/components/portal/download-button";
import { MessageForm } from "@/components/portal/message-form";
import { StatusPill } from "@/components/portal/order-timeline";
import { requireAdmin } from "@/lib/admin-auth";
import { isDatabaseConfigured } from "@/lib/db";
import { getEvents, getOrderById } from "@/lib/orders";
import { formatDateTime, orderNumber } from "@/lib/order-types";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export default async function AdminOrderPage({ params }: Props) {
  await requireAdmin();
  if (!isDatabaseConfigured()) return <SetupNotice database={false} password />;
  const order = await getOrderById(Number((await params).id));
  if (!order) notFound();
  const events = await getEvents(order.id, { includeInternal: true });
  const { details, rows } = order;
  const garments = rows.reduce((sum, row) => sum + row.qty, 0);
  const summary = sizeSummary(rows);

  return (
    <div className="admin-order">
      <Link className="text-button admin-back" href="/admin">← All submissions</Link>
      <div className="admin-title-row">
        <div>
          <p className="eyebrow mono">
            {orderNumber(order.id)} · Submitted {formatDateTime(order.createdAt)}
          </p>
          <h1 className="order-title admin-title">{details.organization}</h1>
          <div className="portal-status-line">
            <StatusPill status={order.status} />
            {details.department ? <span>{details.department}</span> : null}
          </div>
        </div>
      </div>

      <div className="order-layout admin-order-layout">
        <div className="order-main">
          <section className="order-step">
            <h2 className="portal-subhead mono">Order details</h2>
            <dl className="portal-facts">
              <div><dt>Contact</dt><dd>{details.contactName}</dd></div>
              <div><dt>Email</dt><dd><a href={`mailto:${details.contactEmail}`}>{details.contactEmail}</a></dd></div>
              {details.contactPhone ? <div><dt>Phone</dt><dd><a href={`tel:${details.contactPhone}`}>{details.contactPhone}</a></dd></div> : null}
              <div><dt>Needed by</dt><dd>{details.neededBy || "—"}</dd></div>
              <div><dt>Logo</dt><dd>{details.logoName} · {details.placement}</dd></div>
              <div><dt>Thread</dt><dd>{details.thread}</dd></div>
              <div><dt>PO / tag</dt><dd>{details.tag || "—"}</dd></div>
              {details.notes ? <div><dt>Notes</dt><dd className="portal-notes">{details.notes}</dd></div> : null}
            </dl>
          </section>

          <section className="order-step">
            <div className="portal-section-head">
              <h2 className="portal-subhead mono">Roster · {rows.length} people · {garments} garments</h2>
              <DownloadOrderButton className="button button-small" details={details} rows={rows} />
            </div>
            {summary.length ? (
              <div className="size-summary">
                {summary.map((group) => (
                  <div key={group.style}>
                    <p><strong>{styleLabel(group.style)}</strong> · {group.total}</p>
                    <ul>
                      {group.sizes.map(([size, qty]) => (
                        <li key={size}><span>{size}</span><span className="mono">×{qty}</span></li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            ) : null}
            <div className="table-scroll">
              <table className="portal-table">
                <thead>
                  <tr>
                    <th>#</th><th>Name</th><th>Second line</th><th>Department</th><th>Style</th><th>Size</th><th>Qty</th><th>PO / tag</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={row.id}>
                      <td className="mono">{index + 1}</td>
                      <td>{row.name}</td>
                      <td>{row.title}</td>
                      <td>{row.department || details.department}</td>
                      <td>{row.style}</td>
                      <td>{row.size}</td>
                      <td>{row.qty}</td>
                      <td>{row.tag || details.tag}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <aside className="order-aside" aria-label="Manage order">
          <div className="order-card">
            <StatusControl id={order.id} status={order.status} />
          </div>
          <div className="order-card">
            <p className="mono order-card-label">Customer order page</p>
            <CopyCustomerLink token={order.token} />
            <p className="order-card-hint">
              Share this private link if the customer loses it. Anyone with it
              can view and edit the order.
            </p>
          </div>
          <div className="order-card">
            <p className="mono order-card-label">Messages &amp; activity</p>
            <ActivityFeed customerName={details.contactName} events={events} viewer="admin" />
            <MessageForm allowInternal endpoint={`/api/admin/orders/${order.id}`} placeholder="Reply to the customer…" />
          </div>
        </aside>
      </div>
    </div>
  );
}
