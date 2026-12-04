import { orderStatuses, statusInfo, type OrderStatus } from "@/lib/order-types";

const steps = orderStatuses.filter((s) => s.id !== "cancelled");

// The order's progress through production, current step highlighted.
export function OrderTimeline({ status }: { status: OrderStatus }) {
  if (status === "cancelled") {
    return (
      <p className="portal-cancelled" role="status">
        {statusInfo(status).detail} Message us below if this is a mistake.
      </p>
    );
  }
  const current = steps.findIndex((s) => s.id === status);
  return (
    <ol className="timeline">
      {steps.map((step, index) => {
        const state = index < current ? "done" : index === current ? "current" : "upcoming";
        return (
          <li aria-current={state === "current" ? "step" : undefined} className={`timeline-step is-${state}`} key={step.id}>
            <span aria-hidden="true" className="timeline-dot" />
            <span className="timeline-label">{step.label}</span>
            {state === "current" ? <span className="timeline-detail">{step.detail}</span> : null}
          </li>
        );
      })}
    </ol>
  );
}

export function StatusPill({ status }: { status: OrderStatus }) {
  return <span className={`status-pill status-${status}`}>{statusInfo(status).label}</span>;
}
