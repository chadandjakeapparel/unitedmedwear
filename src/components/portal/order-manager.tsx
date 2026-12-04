"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { orderLogos } from "@/content/order";
import { threadColors } from "@/content/site";
import { CoatPreview } from "@/components/order/coat-preview";
import { LogoFields, ProgramDetailsFields } from "@/components/order/order-fields";
import { sizeSummary, styleLabel, type OrderDetails } from "@/components/order/order-export";
import { rowIssues, type RosterRow } from "@/components/order/roster";
import { RosterEditor } from "@/components/order/roster-editor";
import { DownloadOrderButton } from "./download-button";

// The customer's view of a submitted order: a read-only summary, and an edit
// mode (details, logo, roster) while the order is still editable.
export function OrderManager({
  token,
  details: savedDetails,
  rows: savedRows,
  editable,
}: {
  token: string;
  details: OrderDetails;
  rows: RosterRow[];
  editable: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [details, setDetails] = useState(savedDetails);
  const [rows, setRows] = useState(savedRows);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [onlyIssues, setOnlyIssues] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const shown = editing ? { details, rows } : { details: savedDetails, rows: savedRows };
  const logo = orderLogos.find((l) => l.id === shown.details.logoId) ?? orderLogos[0];
  const thread = threadColors.find((t) => t.name === shown.details.thread) ?? threadColors[0];
  const summary = useMemo(() => sizeSummary(shown.rows), [shown.rows]);
  const garments = shown.rows.reduce((sum, row) => sum + (row.qty || 0), 0);
  const previewRow =
    shown.rows.find((row) => row.id === previewId) ?? shown.rows.find((row) => row.name) ?? null;

  function setDetail<K extends keyof OrderDetails>(key: K, value: OrderDetails[K]) {
    setDetails((current) => ({ ...current, [key]: value }));
  }

  function startEditing() {
    setDetails(savedDetails);
    setRows(savedRows);
    setError("");
    setSaved(false);
    setEditing(true);
  }

  async function save() {
    const issueCount = rows.filter((row) => rowIssues(row).length).length;
    if (!rows.length) return setError("Your roster needs at least one person.");
    if (issueCount) {
      setOnlyIssues(true);
      return setError(`${issueCount} ${issueCount === 1 ? "person needs" : "people need"} attention in the roster.`);
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/orders/${token}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ details, rows }),
      });
      const result = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Your changes didn't save. Please try again.");
      setEditing(false);
      setSaved(true);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Your changes didn't save.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="portal-manager">
      <div className="portal-section-head">
        <h2 className="order-step-title">{editing ? "Edit your order" : "Your order"}</h2>
        {editing ? null : editable ? (
          <button className="button button-small" onClick={startEditing} type="button">
            Edit order
          </button>
        ) : (
          <p className="order-card-hint">Production has started, so changes go through a message.</p>
        )}
      </div>
      {saved ? <p className="order-notice" role="status">Changes saved. We&rsquo;ve been notified.</p> : null}

      {editing ? (
        <>
          <section className="order-step">
            <h3 className="portal-subhead mono">Program details</h3>
            <ProgramDetailsFields details={details} setDetail={setDetail} />
          </section>
          <section className="order-step">
            <h3 className="portal-subhead mono">Logo</h3>
            <LogoFields details={details} setDetail={setDetail} />
          </section>
          <section className="order-step">
            <h3 className="portal-subhead mono">Roster</h3>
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
            <label className="field">
              <span className="mono">Notes</span>
              <textarea onChange={(e) => setDetail("notes", e.target.value)} rows={3} value={details.notes} />
            </label>
          </section>
          {error ? <p className="ds-error" role="alert">{error}</p> : null}
          <div className="portal-save-bar">
            <button className="button button-primary" disabled={busy} onClick={() => void save()} type="button">
              {busy ? "Saving…" : "Save changes"}
            </button>
            <button className="button button-ghost" disabled={busy} onClick={() => setEditing(false)} type="button">
              Cancel
            </button>
          </div>
        </>
      ) : (
        <div className="portal-summary">
          <div className="portal-proof">
            <CoatPreview
              logoSrc={logo.src}
              name={previewRow?.name ?? ""}
              placement={shown.details.placement}
              thread={thread.value}
              title={previewRow?.title ?? ""}
            />
          </div>
          <dl className="portal-facts">
            <div><dt>Organization</dt><dd>{shown.details.organization}</dd></div>
            {shown.details.department ? <div><dt>Department</dt><dd>{shown.details.department}</dd></div> : null}
            <div><dt>Contact</dt><dd>{shown.details.contactName} · {shown.details.contactEmail}{shown.details.contactPhone ? ` · ${shown.details.contactPhone}` : ""}</dd></div>
            {shown.details.neededBy ? <div><dt>Needed by</dt><dd>{shown.details.neededBy}</dd></div> : null}
            <div><dt>Logo</dt><dd>{logo.name} · {shown.details.placement}</dd></div>
            <div><dt>Thread</dt><dd>{shown.details.thread}</dd></div>
            {shown.details.tag ? <div><dt>PO / tag</dt><dd>{shown.details.tag}</dd></div> : null}
            {shown.details.notes ? <div><dt>Notes</dt><dd className="portal-notes">{shown.details.notes}</dd></div> : null}
          </dl>
          <div className="portal-roster">
            <p className="mono order-card-label">
              Roster · {shown.rows.length} people · {garments} garments
            </p>
            <div className="table-scroll">
              <table className="portal-table">
                <thead>
                  <tr>
                    <th>Name</th><th>Second line</th><th>Style</th><th>Size</th><th>Qty</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.rows.map((row) => (
                    <tr
                      className={previewRow?.id === row.id ? "is-previewed" : ""}
                      key={row.id}
                      onClick={() => setPreviewId(row.id)}
                    >
                      <td>{row.name}</td>
                      <td>{row.title}</td>
                      <td>{styleLabel(row.style)}</td>
                      <td>{row.size}</td>
                      <td>{row.qty}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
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
            <DownloadOrderButton details={savedDetails} rows={savedRows} />
          </div>
        </div>
      )}
    </div>
  );
}
