"use client";

import { useEffect, useMemo, useState } from "react";
import { logoPlacements, orderLogos } from "@/content/order";
import { threadColors } from "@/content/site";
import { CoatPreview } from "./coat-preview";
import { LogoFields, ProgramDetailsFields } from "./order-fields";
import { RosterEditor } from "./roster-editor";
import {
  downloadOrder,
  orderMailto,
  sizeSummary,
  styleLabel,
  type OrderDetails,
} from "./order-export";
import { rowIssues, type RosterRow } from "./roster";

type Draft = { details: OrderDetails; rows: RosterRow[] };

const DRAFT_KEY = "united-medwear-group-order-v1";

const emptyDetails: OrderDetails = {
  organization: "",
  department: "",
  contactName: "",
  contactEmail: "",
  contactPhone: "",
  tag: "",
  neededBy: "",
  logoId: orderLogos[0].id,
  logoName: orderLogos[0].name,
  placement: logoPlacements[0],
  thread: threadColors[0].name,
  notes: "",
};

// This component only renders in the browser (see group-order-loader), so the
// saved draft can be read during the first render.
function loadDraft(): Draft {
  try {
    const saved = window.localStorage.getItem(DRAFT_KEY);
    if (saved) {
      const draft = JSON.parse(saved) as Draft;
      return {
        details: { ...emptyDetails, ...draft.details },
        rows: Array.isArray(draft.rows) ? draft.rows : [],
      };
    }
  } catch {
    // Storage can be unavailable or hold an older shape; start fresh.
  }
  return { details: emptyDetails, rows: [] };
}

export function GroupOrder() {
  const [initial] = useState(loadDraft);
  const [details, setDetails] = useState<OrderDetails>(initial.details);
  const [rows, setRows] = useState<RosterRow[]>(initial.rows);
  const [onlyIssues, setOnlyIssues] = useState(false);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ details, rows }));
    } catch {
      // Drafts are a convenience; the order still works without them.
    }
  }, [details, rows]);

  const logo = orderLogos.find((l) => l.id === details.logoId) ?? orderLogos[0];
  const thread = threadColors.find((t) => t.name === details.thread) ?? threadColors[0];
  const issues = useMemo(
    () => new Map(rows.map((row) => [row.id, rowIssues(row)])),
    [rows],
  );
  const issueCount = [...issues.values()].filter((list) => list.length).length;
  const garmentCount = rows.reduce((sum, row) => sum + (row.qty || 0), 0);
  const summary = useMemo(() => sizeSummary(rows), [rows]);
  const previewRow =
    rows.find((row) => row.id === previewId) ?? rows.find((row) => row.name) ?? null;

  function setDetail<K extends keyof OrderDetails>(key: K, value: OrderDetails[K]) {
    setDetails((current) => ({ ...current, [key]: value }));
  }

  function missingDetails() {
    const missing = [];
    if (!details.organization.trim()) missing.push("organization");
    if (!details.contactName.trim()) missing.push("contact name");
    if (!/^\S+@\S+\.\S+$/.test(details.contactEmail.trim())) missing.push("a valid email");
    return missing;
  }

  async function handleDownload() {
    setBusy(true);
    try {
      await downloadOrder(details, rows);
    } finally {
      setBusy(false);
    }
  }

  async function handleSend() {
    const missing = missingDetails();
    if (missing.length) {
      setSubmitError(`Add your ${missing.join(", ")} in step 1.`);
      document.getElementById("order-details")?.scrollIntoView({ behavior: "smooth" });
      return;
    }
    if (!rows.length) {
      setSubmitError("Add at least one person to the roster.");
      return;
    }
    if (issueCount) {
      setSubmitError(`${issueCount} ${issueCount === 1 ? "person needs" : "people need"} attention in the roster first.`);
      setOnlyIssues(true);
      document.getElementById("order-roster")?.scrollIntoView({ behavior: "smooth" });
      return;
    }
    setSubmitError("");
    setBusy(true);
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ details, rows, website: "" }),
      });
      const result = (await response.json().catch(() => ({}))) as {
        token?: string;
        error?: string;
        code?: string;
      };
      if (response.ok && result.token) {
        try {
          window.localStorage.removeItem(DRAFT_KEY);
        } catch {
          // Nothing to clear.
        }
        window.location.href = `/order/${result.token}`;
        return;
      }
      if (result.code === "not_configured") {
        // Online ordering isn't switched on yet: fall back to spreadsheet + email.
        await downloadOrder(details, rows);
        window.location.href = orderMailto(details, rows);
        setBusy(false);
        return;
      }
      setSubmitError(result.error ?? "We couldn't send your order. Please try again.");
      setBusy(false);
    } catch {
      setSubmitError("We couldn't reach the server. Check your connection and try again.");
      setBusy(false);
    }
  }

  function startOver() {
    if (window.confirm("Clear this order and start over?")) {
      setDetails(emptyDetails);
      setRows([]);
      setSubmitError("");
    }
  }

  return (
    <div className="order-layout">
      <div className="order-main">
        <section className="order-step" id="order-details">
          <h2 className="order-step-title">
            <span className="mono">01</span> Program details
          </h2>
          <ProgramDetailsFields details={details} setDetail={setDetail} />
        </section>

        <section className="order-step" id="order-logo">
          <h2 className="order-step-title">
            <span className="mono">02</span> Choose your logo
          </h2>
          <LogoFields details={details} setDetail={setDetail} />
        </section>

        <section className="order-step" id="order-roster">
          <h2 className="order-step-title">
            <span className="mono">03</span> Add names
          </h2>
          <RosterEditor
            defaults={{ department: details.department, tag: details.tag }}
            onPreview={setPreviewId}
            onlyIssues={onlyIssues}
            previewId={previewId}
            rows={rows}
            setOnlyIssues={setOnlyIssues}
            setRows={setRows}
          />
        </section>

        <section className="order-step">
          <h2 className="order-step-title">
            <span className="mono">04</span> Anything else?
          </h2>
          <label className="field">
            <span className="mono">Notes (optional)</span>
            <textarea
              onChange={(e) => setDetail("notes", e.target.value)}
              placeholder="Delivery instructions, ceremony date, special requests…"
              rows={3}
              value={details.notes}
            />
          </label>
        </section>
      </div>

      <aside className="order-aside" aria-label="Order summary">
        <div className="order-card">
          <p className="mono order-card-label">
            Proof · {previewRow?.name ? previewRow.name : "Sample"}
          </p>
          <CoatPreview
            logoSrc={logo.src}
            name={previewRow?.name ?? "Dr. Jordan Lee"}
            placement={details.placement}
            thread={thread.value}
            title={previewRow ? previewRow.title : "Chief Resident"}
          />
          <p className="order-card-hint">Click any row to preview that person&rsquo;s coat.</p>
        </div>

        <div className="order-card">
          <p className="mono order-card-label">Order summary</p>
          <dl className="order-totals">
            <div>
              <dt>People</dt>
              <dd>{rows.length}</dd>
            </div>
            <div>
              <dt>Garments</dt>
              <dd>{garmentCount}</dd>
            </div>
            <div>
              <dt>Logo</dt>
              <dd>{logo.name}</dd>
            </div>
          </dl>
          {summary.length ? (
            <div className="size-summary">
              {summary.map((group) => (
                <div key={group.style}>
                  <p>
                    <strong>{styleLabel(group.style)}</strong> · {group.total}
                  </p>
                  <ul>
                    {group.sizes.map(([size, qty]) => (
                      <li key={size}>
                        <span>{size}</span>
                        <span className="mono">×{qty}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ) : null}

          {submitError ? <p className="ds-error" role="alert">{submitError}</p> : null}

          <div className="order-actions">
            <button className="button button-primary" disabled={busy} onClick={() => void handleSend()} type="button">
              {busy ? "Sending…" : "Send order"}
            </button>
            <button
              className="button button-ghost"
              disabled={!rows.length || busy}
              onClick={() => void handleDownload()}
              type="button"
            >
              Download spreadsheet
            </button>
          </div>
          <p className="order-card-hint">
            After you send, you get a private order page to track progress,
            message us, and make changes until production starts.
          </p>
          <button className="text-button" onClick={startOver} type="button">
            Start over
          </button>
          <p className="order-card-hint">Your draft is saved in this browser until you send it.</p>
        </div>
      </aside>
    </div>
  );
}
