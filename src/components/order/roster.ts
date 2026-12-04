// Roster model and import parsing for group orders. Handles the spreadsheets
// customers already send: a name cell that may hold a second line (a title such
// as "Chief Resident"), department, style number, size, quantity and tag.

import { baseSizes, coatStyles, type Fit } from "@/content/order";

export type RosterRow = {
  id: string;
  name: string;
  title: string;
  department: string;
  style: string;
  size: string;
  qty: number;
  tag: string;
};

export type Field = Exclude<keyof RosterRow, "id">;

let nextId = 0;
export function newRow(values: Partial<RosterRow> = {}): RosterRow {
  nextId += 1;
  return {
    id: `row-${Date.now().toString(36)}-${nextId}`,
    name: "",
    title: "",
    department: "",
    style: "",
    size: "",
    qty: 1,
    tag: "",
    ...values,
  };
}

// Sizes arrive as "M", "XL Tall", "Petite M", "2X", "xxl tall" and so on.
// Normalize to "<base>" or "<base> <fit>"; return null when unrecognized.
export function normalizeSize(raw: string): string | null {
  const text = raw.trim().toUpperCase().replace(/\s+/g, " ");
  if (!text) return null;
  let fit: Fit = "Regular";
  let rest = text;
  if (/\bTALL\b|\bT$/.test(rest)) {
    fit = "Tall";
    rest = rest.replace(/\bTALL\b|\bT$/, "");
  } else if (/\bPETITE\b|\bP$/.test(rest)) {
    fit = "Petite";
    rest = rest.replace(/\bPETITE\b|\bP$/, "");
  }
  rest = rest
    .replace(/[^A-Z0-9]/g, "")
    .replace(/^(X{2,5})L$/, (_, xs: string) => `${xs.length}XL`)
    .replace(/^(\d)X$/, "$1XL")
    .replace(/^SMALL$/, "S")
    .replace(/^MEDIUM$/, "M")
    .replace(/^LARGE$/, "L");
  if (!baseSizes.includes(rest)) return null;
  return fit === "Regular" ? rest : `${rest} ${fit}`;
}

export function normalizeStyle(raw: string) {
  const text = raw.trim();
  const match = coatStyles.find((style) => text.includes(style.code));
  return match ? match.code : text;
}

export function rowIssues(row: RosterRow) {
  const issues: string[] = [];
  if (!row.name.trim()) issues.push("Name is missing");
  if (!row.style) issues.push("Style is missing");
  else if (!coatStyles.some((style) => style.code === row.style)) {
    issues.push(`Unknown style "${row.style}"`);
  }
  if (!row.size) issues.push("Size is missing");
  else if (!normalizeSize(row.size)) issues.push(`Unrecognized size "${row.size}"`);
  if (!(row.qty >= 1)) issues.push("Quantity must be at least 1");
  return issues;
}

// Parses tab- or comma-separated text, including Excel's quoted cells that
// contain line breaks (how a two-line name cell is copied to the clipboard).
export function parseDelimited(text: string, delimiter = detectDelimiter(text)) {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
    } else if (char === '"' && cell === "") {
      quoted = true;
    } else if (char === delimiter) {
      row.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

// Spreadsheet copies are tab-separated; anything without a tab is CSV.
function detectDelimiter(text: string) {
  return text.includes("\t") ? "\t" : ",";
}

const headerPatterns: [Field, RegExp][] = [
  ["department", /residen|depart|program|dept|division|unit/i],
  ["style", /style|item|sku|product/i],
  ["size", /size/i],
  ["qty", /qty|quant|count/i],
  ["tag", /tag|\bpo\b|purchase|order no/i],
  ["title", /title|position|second line|line 2|role/i],
  ["name", /name/i],
];

const defaultOrder: Field[] = ["name", "department", "style", "size", "qty", "tag"];

type Cell = string | number | boolean | Date | null | undefined;

export type ImportResult = {
  rows: RosterRow[];
  skipped: number;
  usedHeader: boolean;
};

// Turns spreadsheet rows (from a file or a paste) into roster rows.
export function rowsFromTable(table: Cell[][]): ImportResult {
  const text = (cell: Cell) =>
    cell === null || cell === undefined ? "" : String(cell).trim();
  const nonEmpty = table.filter((row) => row.some((cell) => text(cell)));
  if (!nonEmpty.length) return { rows: [], skipped: 0, usedHeader: false };

  // Map columns from a header row when one is recognizable.
  const header = nonEmpty[0].map(text);
  const mapping = new Map<number, Field>();
  header.forEach((title, index) => {
    if (!title) return;
    const match = headerPatterns.find(
      ([field, pattern]) =>
        pattern.test(title) && ![...mapping.values()].includes(field),
    );
    if (match) mapping.set(index, match[0]);
  });
  const usedHeader = mapping.size >= 2 && [...mapping.values()].includes("name");
  if (!usedHeader) {
    mapping.clear();
    defaultOrder.forEach((field, index) => mapping.set(index, field));
  }

  const body = usedHeader ? nonEmpty.slice(1) : nonEmpty;
  let skipped = 0;
  const rows: RosterRow[] = [];
  for (const cells of body) {
    const values: Partial<RosterRow> = {};
    mapping.forEach((field, index) => {
      const value = text(cells[index]);
      if (field === "qty") {
        const qty = Number.parseInt(value, 10);
        values.qty = Number.isFinite(qty) && qty > 0 ? qty : 1;
      } else {
        values[field] = value;
      }
    });

    // A name cell may carry the second line itself.
    const [first = "", ...more] = (values.name ?? "").split(/\r?\n/);
    values.name = first.trim();
    const extra = more.map((line) => line.trim()).filter(Boolean).join(" ");
    values.title = [values.title ?? "", extra].filter(Boolean).join(" ");

    if (!values.name) {
      skipped += 1;
      continue;
    }
    if (values.style) values.style = normalizeStyle(values.style);
    if (values.size) values.size = normalizeSize(values.size) ?? values.size;
    rows.push(newRow(values));
  }
  return { rows, skipped, usedHeader };
}
