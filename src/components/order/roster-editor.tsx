"use client";

import { useMemo, useRef, useState, type Dispatch, type DragEvent, type SetStateAction } from "react";
import { readSheet } from "read-excel-file/browser";
import { baseSizes, coatStyles, fits } from "@/content/order";
import { downloadTemplate } from "./order-export";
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

const allSizes = fits.flatMap((fit) =>
  baseSizes.map((size) => (fit === "Regular" ? size : `${size} ${fit}`)),
);

// Roster import (spreadsheet, paste or typing) and the editable table, shared
// by the order form and the customer's order page.
export function RosterEditor({
  rows,
  setRows,
  defaults,
  previewId,
  onPreview,
  onlyIssues,
  setOnlyIssues,
}: {
  rows: RosterRow[];
  setRows: Dispatch<SetStateAction<RosterRow[]>>;
  defaults: { department: string; tag: string };
  previewId: string | null;
  onPreview: (id: string) => void;
  onlyIssues: boolean;
  setOnlyIssues: (value: boolean) => void;
}) {
  const [method, setMethod] = useState<Method>("upload");
  const [pasteText, setPasteText] = useState("");
  const [notice, setNotice] = useState<Notice>(null);
  const [dragging, setDragging] = useState(false);
  const tableRef = useRef<HTMLTableSectionElement>(null);

  const issues = useMemo(
    () => new Map(rows.map((row) => [row.id, rowIssues(row)])),
    [rows],
  );
  const issueCount = [...issues.values()].filter((list) => list.length).length;
  const garmentCount = rows.reduce((sum, row) => sum + (row.qty || 0), 0);
  const visibleRows = onlyIssues
    ? rows.filter((row) => issues.get(row.id)?.length)
    : rows;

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

  return (
    <>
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
                className={`${rowProblems.length ? "has-issue" : ""}${previewId === row.id ? " is-previewed" : ""}`}
                data-row={row.id}
                key={row.id}
                onFocus={() => onPreview(row.id)}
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
                    placeholder={defaults.department || "Department"}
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
                    placeholder={defaults.tag || "—"}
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
    </>
  );
}
