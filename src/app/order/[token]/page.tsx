import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActivityFeed } from "@/components/portal/activity-feed";
import { MessageForm } from "@/components/portal/message-form";
import { OrderManager } from "@/components/portal/order-manager";
import { OrderTimeline, StatusPill } from "@/components/portal/order-timeline";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { isDatabaseConfigured } from "@/lib/db";
import { getEvents, getOrderByToken } from "@/lib/orders";
import { editableStatuses, formatDateTime, orderNumber } from "@/lib/order-types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your order | United Medwear",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

type Props = { params: Promise<{ token: string }> };

export default async function OrderPortalPage({ params }: Props) {
  if (!isDatabaseConfigured()) notFound();
  const { token } = await params;
  const order = await getOrderByToken(token);
  if (!order) notFound();
  const events = await getEvents(order.id);
  const editable = editableStatuses.includes(order.status);

  return (
    <>
      <SiteHeader />
      <main id="main-content">
        <section className="order-hero portal-hero">
          <div className="container">
            <p className="eyebrow mono">
              Order {orderNumber(order.id)} · Submitted {formatDateTime(order.createdAt)}
            </p>
            <h1 className="order-title">{order.details.organization}</h1>
            <div className="portal-status-line">
              <StatusPill status={order.status} />
              {order.details.department ? <span>{order.details.department}</span> : null}
            </div>
            <p className="portal-bookmark">
              <strong>Bookmark this page.</strong>{" "}
              It&rsquo;s your private link to
              this order: anyone with it can view and change the order, so share
              it only with people who should.
            </p>
          </div>
        </section>
        <div className="container order-container">
          <OrderTimeline status={order.status} />
          <div className="order-layout portal-layout">
            <div className="order-main">
              <OrderManager details={order.details} editable={editable} rows={order.rows} token={token} />
            </div>
            <aside className="order-aside" aria-label="Messages">
              <div className="order-card">
                <p className="mono order-card-label">Messages &amp; updates</p>
                <ActivityFeed customerName={order.details.contactName} events={events} viewer="customer" />
                {order.status !== "cancelled" ? (
                  <MessageForm endpoint={`/api/orders/${token}`} placeholder="Ask a question or tell us about a change…" />
                ) : null}
              </div>
            </aside>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
