// Server-side checks for order submissions and customer edits. The form
// checks the same things in the browser; this guards the API itself.

import { logoPlacements, orderLogos } from "@/content/order";
import { threadColors } from "@/content/site";
import type { OrderDetails } from "@/components/order/order-export";
import { normalizeSize, rowIssues, type RosterRow } from "@/components/order/roster";

const MAX_ROWS = 1000;
const MAX_TEXT = 200;
const MAX_NOTES = 4000;

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; error: string };

function text(value: unknown, max = MAX_TEXT) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export function cleanDetails(input: unknown): ValidationResult<OrderDetails> {
  const raw = (input ?? {}) as Record<string, unknown>;
  const logo = orderLogos.find((l) => l.id === raw.logoId) ?? orderLogos[0];
  const details: OrderDetails = {
    organization: text(raw.organization),
    department: text(raw.department),
    contactName: text(raw.contactName),
    contactEmail: text(raw.contactEmail),
    contactPhone: text(raw.contactPhone, 40),
    tag: text(raw.tag),
    neededBy: /^\d{4}-\d{2}-\d{2}$/.test(text(raw.neededBy)) ? text(raw.neededBy) : "",
    logoId: logo.id,
    logoName: logo.name,
    placement: logoPlacements.includes(text(raw.placement)) ? text(raw.placement) : logoPlacements[0],
    thread: threadColors.some((t) => t.name === raw.thread) ? text(raw.thread) : threadColors[0].name,
    notes: text(raw.notes, MAX_NOTES),
  };
  const missing = [];
  if (!details.organization) missing.push("organization");
  if (!details.contactName) missing.push("contact name");
  if (!/^\S+@\S+\.\S+$/.test(details.contactEmail)) missing.push("a valid email");
  if (missing.length) return { ok: false, error: `Missing ${missing.join(", ")}.` };
  return { ok: true, value: details };
}

export function cleanRows(input: unknown): ValidationResult<RosterRow[]> {
  if (!Array.isArray(input) || !input.length) {
    return { ok: false, error: "Add at least one person to the roster." };
  }
  if (input.length > MAX_ROWS) {
    return { ok: false, error: `Orders are limited to ${MAX_ROWS} people. Split larger rosters into separate orders.` };
  }
  const rows: RosterRow[] = input.map((item, index) => {
    const raw = (item ?? {}) as Record<string, unknown>;
    const qty = Number(raw.qty);
    const size = text(raw.size, 40);
    return {
      id: text(raw.id, 80) || `row-${index + 1}`,
      name: text(raw.name),
      title: text(raw.title),
      department: text(raw.department),
      style: text(raw.style, 40),
      size: normalizeSize(size) ?? size,
      qty: Number.isInteger(qty) ? Math.min(Math.max(qty, 1), 50) : 1,
      tag: text(raw.tag, 80),
    };
  });
  const problems = rows
    .map((row, index) => ({ index, issues: rowIssues(row) }))
    .filter((entry) => entry.issues.length);
  if (problems.length) {
    const first = problems[0];
    return {
      ok: false,
      error: `${problems.length} roster ${problems.length === 1 ? "row needs" : "rows need"} attention (row ${first.index + 1}: ${first.issues[0]}).`,
    };
  }
  return { ok: true, value: rows };
}

export function cleanMessage(input: unknown) {
  return text(input, MAX_NOTES);
}
