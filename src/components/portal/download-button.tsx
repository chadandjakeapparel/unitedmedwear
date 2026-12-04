"use client";

import { useState } from "react";
import { downloadOrder, type OrderDetails } from "@/components/order/order-export";
import type { RosterRow } from "@/components/order/roster";

export function DownloadOrderButton({
  details,
  rows,
  className = "button button-ghost",
}: {
  details: OrderDetails;
  rows: RosterRow[];
  className?: string;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      className={className}
      disabled={busy || !rows.length}
      onClick={async () => {
        setBusy(true);
        try {
          await downloadOrder(details, rows);
        } finally {
          setBusy(false);
        }
      }}
      type="button"
    >
      {busy ? "Preparing…" : "Download spreadsheet"}
    </button>
  );
}
