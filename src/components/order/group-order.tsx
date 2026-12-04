"use client";

import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { readSheet } from "read-excel-file/browser";
import {
  baseSizes,
  coatStyles,
  fits,
  logoPlacements,
  orderLogos,
} from "@/content/order";
import { threadColors } from "@/content/site";
import { CoatPreview } from "./coat-preview";
import {
  downloadOrder,
  downloadTemplate,
  orderMailto,
  sizeSummary,
  styleLabel,
  type OrderDetails,
} from "./order-export";
import {
  newRow,
  parseDelimited,
  rowIssues,
  rowsFromTable,
  type Field,
  type RosterRow,
} from "./roster";

type Method = "upload" | "paste" | "type";
type Notice = { kind: "ok" | "error"; text: string } | null;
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

const allSizes = fits.flatMap((fit) =>
  baseSizes.map((size) => (fit === "Regular" ? size : `${size} ${fit}`)),
);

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
  const [method, setMethod] = useState<Method>("upload");
  const [pasteText, setPasteText] = useState("");
  const [notice, setNotice] = useState<Notice>(null);
  const [dragging, setDragging] = useState(false);
  const [onlyIssues, setOnlyIssues] = useState(false);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState("");
  const [busy, setBusy] = useState(false);
  const tableRef = useRef<HTMLTableSectionElement>(null);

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
  const visibleRows = onlyIssues
    ? rows.filter((row) => issues.get(row.id)?.length)
    : rows;
  const previewRow =
    rows.find((row) => row.id === previewId) ?? rows.find((row) => row.name) ?? null;

  function setDetail<K extends keyof OrderDetails>(key: K, value: OrderDetails[K]) {
    setDetails((current) => ({ ...current, [key]: value }));
  }

  function chooseLogo(id: string) {
    const next = orderLogos.find((l) => l.id === id) ?? orderLogos[0];
    setDetails((current) => ({ ...current, logoId: next.id, logoName: next.name }));
  }

  function addImported(table: Parameters<typeof rowsFromTable>[0], source: string) {
    const result = rowsFromTable(table);
    if (!result.rows.length) {
      setNotice({
        kind: "error",
        text: `No names found in ${source}. Put one person per row with the name in the first column, or include a header row with a "Name" column.`,
      });
      return;
    }
    setRows((current) => [...current.filter((row) => row.name.trim()), ...result.rows]);
    const needsWork = result.rows.filter((row) => rowIssues(row).length).length;
    setNotice({
      kind: "ok",
      text: [
        `Added ${result.rows.length} ${result.rows.length === 1 ? "person" : "people"} from ${source}.`,
        result.usedHeader ? "Columns were matched from the header row." : "No header row found, so columns were read in template order.",
        result.skipped ? `${result.skipped} rows without a name were skipped.` : "",
        needsWork
          ? `${needsWork} ${needsWork === 1 ? "needs a style or size; it's" : "need a style or size; they're"} highlighted below.`
          : "",
      ]
        .filter(Boolean)
        .join(" "),
    });
  }

  async function importFile(file: File) {
    setNotice(null);
    const name = file.name.toLowerCase();
    try {
      if (name.endsWith(".xlsx")) {
        addImported(await readSheet(file), file.name);
      } else if (name.endsWith(".csv") || name.endsWith(".txt") || name.endsWith(".tsv")) {
        addImported(parseDelimited(await file.text()), file.name);
      } else if (name.endsWith(".xls")) {
        setNotice({
          kind: "error",
          text: "That's an older .xls file. In Excel choose File → Save As → Excel Workbook (.xlsx), then upload it again, or paste the rows instead.",
        });
      } else {
        setNotice({ kind: "error", text: "Upload an Excel workbook (.xlsx) or a CSV file." });
      }
    } catch {
      setNotice({
        kind: "error",
        text: "We couldn't read that file. Try saving it again as .xlsx, or copy the rows and paste them instead.",
      });
    }
  }

  function importPaste() {
    if (!pasteText.trim()) return;
    addImported(parseDelimited(pasteText), "your pasted rows");
    setPasteText("");
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void importFile(file);
  }

  function updateRow(id: string, field: Field, value: string) {
    setRows((current) =>
      current.map((row) =>
        row.id === id
          ? { ...row, [field]: field === "qty" ? Math.max(0, Number.parseInt(value, 10) || 0) : value }
          : row,
      ),
    );
  }

  function addRow(focus = true) {
    const last = rows[rows.length - 1];
    // Carry style and department forward; most rosters repeat them.
    const row = newRow({ style: last?.style ?? "", department: last?.department ?? "" });
    setRows((current) => [...current, row]);
    setOnlyIssues(false);
    if (focus) {
      requestAnimationFrame(() =>
        tableRef.current
          ?.querySelector<HTMLInputElement>(`[data-row="${row.id}"] input[name="name"]`)
          ?.focus(),
      );
    }
  }

  function removeRow(id: string) {
    setRows((current) => current.filter((row) => row.id !== id));
  }

  function clearRoster() {
    if (window.confirm(`Remove all ${rows.length} people from this order?`)) {
      setRows([]);
      setNotice(null);
    }
  }

  function startTyping() {
    setMethod("type");
    if (!rows.length) addRow();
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
    await handleDownload();
    window.location.href = orderMailto(details, rows);
  }

  function startOver() {
    if (window.confirm("Clear this order and start over?")) {
      setDetails(emptyDetails);
      setRows([]);
      setNotice(null);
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
          <div className="form-row">
            <label className="field">
              <span className="mono">Organization</span>
              <input
                autoComplete="organization"
                onChange={(e) => setDetail("organization", e.target.value)}
                placeholder="e.g. Florida Atlantic University"
                value={details.organization}
              />
            </label>
            <label className="field">
              <span className="mono">Department / program</span>
              <input
                onChange={(e) => setDetail("department", e.target.value)}
                placeholder="e.g. General Surgery Residency"
                value={details.department}
              />
            </label>
          </div>
          <div className="form-row">
            <label className="field">
              <span className="mono">Your name</span>
              <input
                autoComplete="name"
                onChange={(e) => setDetail("contactName", e.target.value)}
                value={details.contactName}
              />
            </label>
            <label className="field">
              <span className="mono">Work email</span>
              <input
                autoComplete="email"
                onChange={(e) => setDetail("contactEmail", e.target.value)}
                type="email"
                value={details.contactEmail}
              />
            </label>
          </div>
          <div className="form-row form-row-3">
            <label className="field">
              <span className="mono">Phone (optional)</span>
              <input
                autoComplete="tel"
                onChange={(e) => setDetail("contactPhone", e.target.value)}
                type="tel"
                value={details.contactPhone}
              />
            </label>
            <label className="field">
              <span className="mono">PO / tag number</span>
              <input
                onChange={(e) => setDetail("tag", e.target.value)}
                placeholder="Applies to every row"
                value={details.tag}
              />
            </label>
            <label className="field">
              <span className="mono">Needed by</span>
              <input
                onChange={(e) => setDetail("neededBy", e.target.value)}
                type="date"
                value={details.neededBy}
              />
            </label>
          </div>
        </section>

        <section className="order-step" id="order-logo">
          <h2 className="order-step-title">
            <span className="mono">02</span> Choose your logo
          </h2>
          <div className="logo-grid" role="radiogroup" aria-label="Logo">
            {orderLogos.map((option) => (
              <label
                className={`logo-option${option.id === logo.id ? " is-selected" : ""}`}
                key={option.id}
              >
                <input
                  checked={option.id === logo.id}
                  className="visually-hidden"
                  name="logo"
                  onChange={() => chooseLogo(option.id)}
                  type="radio"
                  value={option.id}
                />
                {/* eslint-disable-next-line @next/next/no-img-element -- small static SVGs */}
                <img alt="" src={option.src} />
                <span>{option.name}</span>
              </label>
            ))}
          </div>
          <div className="form-row">
            <div className="field">
              <span className="mono">Logo placement</span>
              <div className="segmented segmented-small">
                {logoPlacements.map((option) => (
                  <button
                    aria-pressed={details.placement === option}
                    key={option}
                    onClick={() => setDetail("placement", option)}
                    type="button"
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <span className="mono">Name thread · {thread.name}</span>
              <div className="threads">
                {threadColors
                  .filter((option) => option.name !== "White")
                  .map((option) => (
                    <button
                      aria-label={`${option.name} thread`}
                      aria-pressed={thread.name === option.name}
                      key={option.name}
                      onClick={() => setDetail("thread", option.name)}
                      style={{ background: option.value }}
                      title={option.name}
                      type="button"
                    />
                  ))}
              </div>
            </div>
          </div>
        </section>

        <section className="order-step" id="order-roster">
          <h2 className="order-step-title">
            <span className="mono">03</span> Add names
          </h2>
          <div className="segmented" role="group" aria-label="How to add names">
            {(
              [
                ["upload", "Upload spreadsheet"],
                ["paste", "Paste from Excel"],
                ["type", "Type names"],
              ] as const
            ).map(([id, label]) => (
              <button
                aria-pressed={method === id}
                key={id}
                onClick={() => (id === "type" ? startTyping() : setMethod(id))}
                type="button"
              >
                {label}
              </button>
            ))}
          </div>

          {method === "upload" ? (
            <div className="method-panel">
              <label
                className={`dropzone${dragging ? " is-dragging" : ""}`}
                onDragLeave={() => setDragging(false)}
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragging(true);
                }}
                onDrop={handleDrop}
              >
                <span className="dropzone-title">Drop your roster here, or browse</span>
                <span className="mono">Excel .xlsx or CSV · one person per row</span>
                <input
                  accept=".xlsx,.csv,.tsv,.txt,.xls"
                  className="visually-hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void importFile(file);
                    event.target.value = "";
                  }}
                  type="file"
                />
              </label>
              <p className="method-help">
                Columns are matched by their headers: name, department or
                residency, style number, size, quantity and tag. A second line
                inside the name cell (such as &ldquo;Chief Resident&rdquo;) is
                kept as the embroidered title.{" "}
                <button className="text-button" onClick={() => void downloadTemplate()} type="button">
                  Download the template
                </button>
              </p>
            </div>
          ) : null}

          {method === "paste" ? (
            <div className="method-panel">
              <label className="field">
                <span className="mono">Copy rows in Excel or Google Sheets, then paste here</span>
                <textarea
                  onChange={(e) => setPasteText(e.target.value)}
                  placeholder={"Name\tDepartment\tStyle\tSize\tQty\nJordan Lee, MD\tGeneral Surgery\t7302\tL\t1"}
                  rows={6}
                  value={pasteText}
                />
              </label>
              <button
                className="button button-primary"
                disabled={!pasteText.trim()}
                onClick={importPaste}
                type="button"
              >
                Add pasted rows
              </button>
            </div>
          ) : null}

          {method === "type" ? (
            <p className="method-help">
              Type each person into the table below. Press Enter in the last
              row to add the next person; style and department carry forward.
            </p>
          ) : null}

          {notice ? (
            <p className={notice.kind === "ok" ? "order-notice" : "ds-error"} role="status">
              {notice.text}
            </p>
          ) : null}

          <div className="roster-toolbar">
            <p className="mono">
              {rows.length} {rows.length === 1 ? "person" : "people"} · {garmentCount} garments
              {issueCount ? (
                <span className="roster-issue-count"> · {issueCount} need attention</span>
              ) : null}
            </p>
            <div className="roster-toolbar-actions">
              {issueCount ? (
                <label className="check">
                  <input
                    checked={onlyIssues}
                    onChange={(e) => setOnlyIssues(e.target.checked)}
                    type="checkbox"
                  />
                  <span>Only show rows that need attention</span>
                </label>
              ) : null}
              {rows.length ? (
                <button className="text-button" onClick={clearRoster} type="button">
                  Clear roster
                </button>
              ) : null}
            </div>
          </div>

          <div className="roster-scroll">
            <table className="roster">
              <thead>
                <tr>
                  <th className="mono">#</th>
                  <th className="mono">Name</th>
                  <th className="mono">Second line</th>
                  <th className="mono">Department</th>
                  <th className="mono">Style</th>
                  <th className="mono">Size</th>
                  <th className="mono">Qty</th>
                  <th className="mono">Tag</th>
                  <th>
                    <span className="visually-hidden">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody ref={tableRef}>
                {visibleRows.map((row) => {
                  const rowProblems = issues.get(row.id) ?? [];
                  const isLast = row.id === rows[rows.length - 1]?.id;
                  const index = rows.indexOf(row);
                  return (
                    <tr
                      className={`${rowProblems.length ? "has-issue" : ""}${previewRow?.id === row.id ? " is-previewed" : ""}`}
                      data-row={row.id}
                      key={row.id}
                      onFocus={() => setPreviewId(row.id)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" && isLast && event.target instanceof HTMLInputElement) {
                          event.preventDefault();
                          addRow();
                        }
                      }}
                    >
                      <td className="mono roster-index" title={rowProblems.join(". ")}>
                        {rowProblems.length ? <span aria-hidden="true" className="issue-dot" /> : null}
                        {index + 1}
                        {rowProblems.length ? (
                          <span className="visually-hidden">: {rowProblems.join(". ")}</span>
                        ) : null}
                      </td>
                      <td>
                        <input
                          aria-label={`Name, row ${index + 1}`}
                          name="name"
                          onChange={(e) => updateRow(row.id, "name", e.target.value)}
                          placeholder="Name, credentials"
                          value={row.name}
                        />
                      </td>
                      <td>
                        <input
                          aria-label={`Second line, row ${index + 1}`}
                          onChange={(e) => updateRow(row.id, "title", e.target.value)}
                          placeholder="Optional"
                          value={row.title}
                        />
                      </td>
                      <td>
                        <input
                          aria-label={`Department, row ${index + 1}`}
                          onChange={(e) => updateRow(row.id, "department", e.target.value)}
                          placeholder={details.department || "Department"}
                          value={row.department}
                        />
                      </td>
                      <td>
                        <select
                          aria-label={`Style, row ${index + 1}`}
                          onChange={(e) => updateRow(row.id, "style", e.target.value)}
                          value={row.style}
                        >
                          <option value="">Choose</option>
                          {coatStyles.map((style) => (
                            <option key={style.code} value={style.code}>
                              {style.code} · {style.label.replace(" lab coat", "")}
                            </option>
                          ))}
                          {row.style && !coatStyles.some((s) => s.code === row.style) ? (
                            <option value={row.style}>{row.style} (as entered)</option>
                          ) : null}
                        </select>
                      </td>
                      <td>
                        <select
                          aria-label={`Size, row ${index + 1}`}
                          onChange={(e) => updateRow(row.id, "size", e.target.value)}
                          value={row.size}
                        >
                          <option value="">Choose</option>
                          {fits.map((fit) => (
                            <optgroup key={fit} label={fit}>
                              {allSizes
                                .filter((size) => (fit === "Regular" ? !size.includes(" ") : size.endsWith(fit)))
                                .map((size) => (
                                  <option key={size} value={size}>
                                    {size}
                                  </option>
                                ))}
                            </optgroup>
                          ))}
                          {row.size && !allSizes.includes(row.size) ? (
                            <option value={row.size}>{row.size} (as entered)</option>
                          ) : null}
                        </select>
                      </td>
                      <td>
                        <input
                          aria-label={`Quantity, row ${index + 1}`}
                          className="roster-qty"
                          inputMode="numeric"
                          min={1}
                          onChange={(e) => updateRow(row.id, "qty", e.target.value)}
                          type="number"
                          value={row.qty || ""}
                        />
                      </td>
                      <td>
                        <input
                          aria-label={`Tag, row ${index + 1}`}
                          onChange={(e) => updateRow(row.id, "tag", e.target.value)}
                          placeholder={details.tag || "—"}
                          value={row.tag}
                        />
                      </td>
                      <td>
                        <button
                          aria-label={`Remove row ${index + 1}`}
                          className="roster-remove"
                          onClick={() => removeRow(row.id)}
                          type="button"
                        >
                          ×
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!rows.length ? (
              <p className="roster-empty">
                No names yet. Upload a spreadsheet, paste rows, or add people one
                at a time.
              </p>
            ) : null}
          </div>
          <button className="button button-ghost roster-add" onClick={() => addRow()} type="button">
            + Add person
          </button>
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
              Send order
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
            Send order downloads your order spreadsheet and opens an email to
            United Medwear. Attach the downloaded file before sending.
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
