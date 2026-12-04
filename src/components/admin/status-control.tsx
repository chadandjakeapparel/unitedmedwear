"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { orderStatuses, type OrderStatus } from "@/lib/order-types";

export function StatusControl({ id, status }: { id: number; status: OrderStatus }) {
  const router = useRouter();
  const [value, setValue] = useState<OrderStatus>(status);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    setBusy(true);
    setError("");
    const response = await fetch(`/api/admin/orders/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: value }),
    }).catch(() => null);
    if (response?.ok) router.refresh();
    else {
      const result = (await response?.json().catch(() => ({}))) as { error?: string } | undefined;
      setError(result?.error ?? "Couldn't update the status.");
    }
    setBusy(false);
  }

  return (
    <div className="status-control">
      <label className="field">
        <span className="mono">Status</span>
        <select onChange={(e) => setValue(e.target.value as OrderStatus)} value={value}>
          {orderStatuses.map((s) => (
            <option key={s.id} value={s.id}>{s.label}</option>
          ))}
        </select>
      </label>
      <button className="button button-primary" disabled={busy || value === status} onClick={() => void save()} type="button">
        {busy ? "Updating…" : "Update status"}
      </button>
      <p className="order-card-hint">
        The customer sees the new status on their order page. Orders can be
        edited by the customer until they reach In production.
      </p>
      {error ? <p className="ds-error" role="alert">{error}</p> : null}
    </div>
  );
}
