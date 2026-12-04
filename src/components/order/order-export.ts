// Builds the order spreadsheet, the blank template and the email handoff.

import writeXlsxFile, { type SheetData } from "write-excel-file/browser";
import { business } from "@/content/site";
import { baseSizes, coatStyles, fits, rosterColumns } from "@/content/order";
import { normalizeSize, type RosterRow } from "./roster";

export type OrderDetails = {
  organization: string;
  department: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  tag: string;
  neededBy: string;
  logoId: string;
  logoName: string;
  placement: string;
  thread: string;
  notes: string;
};

const bold = { fontWeight: "bold" as const };

export function styleLabel(code: string) {
  const style = coatStyles.find((s) => s.code === code);
  return style ? `${style.label} (${style.detail})` : code;
}

// Counts garments by style and size, in catalog order.
export function sizeSummary(rows: RosterRow[]) {
  const counts = new Map<string, Map<string, number>>();
  for (const row of rows) {
    const size = normalizeSize(row.size) ?? (row.size || "No size");
    const style = row.style || "No style";
    const bySize = counts.get(style) ?? new Map<string, number>();
    bySize.set(size, (bySize.get(size) ?? 0) + row.qty);
    counts.set(style, bySize);
  }
  const order = fits.flatMap((fit) =>
    baseSizes.map((size) => (fit === "Regular" ? size : `${size} ${fit}`)),
  );
  const rank = (size: string) => {
    const index = order.indexOf(size);
    return index === -1 ? order.length : index;
  };
  return [...counts.entries()].map(([style, bySize]) => ({
    style,
    sizes: [...bySize.entries()].sort((a, b) => rank(a[0]) - rank(b[0])),
    total: [...bySize.values()].reduce((sum, n) => sum + n, 0),
  }));
}

function fileSlug(text: string) {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40) || "order"
  );
}

export function orderFileName(details: OrderDetails) {
  const date = new Date().toISOString().slice(0, 10);
  return `united-medwear-order-${fileSlug(details.organization || details.department)}-${date}.xlsx`;
}

export async function downloadOrder(details: OrderDetails, rows: RosterRow[]) {
  const roster: SheetData = [
    rosterColumns.map((title) => ({ value: title, ...bold })),
    ...rows.map((row) => [
      row.name,
      row.title,
      row.department || details.department,
      row.style,
      normalizeSize(row.size) ?? row.size,
      { value: row.qty, type: Number },
      row.tag || details.tag,
    ]),
  ];

  const info: [string, string][] = [
    ["Organization", details.organization],
    ["Department / program", details.department],
    ["Contact", details.contactName],
    ["Email", details.contactEmail],
    ["Phone", details.contactPhone],
    ["PO / tag number", details.tag],
    ["Needed by", details.neededBy],
    ["Logo", `${details.logoName} (${details.logoId})`],
    ["Logo placement", details.placement],
    ["Name thread color", details.thread],
    ["People", String(rows.length)],
    ["Garments", String(rows.reduce((sum, row) => sum + row.qty, 0))],
    ["Notes", details.notes],
  ];
  const detailsSheet: SheetData = info.map(([label, value]) => [
    { value: label, ...bold },
    value,
  ]);

  const summarySheet: SheetData = [
    [
      { value: "Style", ...bold },
      { value: "Size", ...bold },
      { value: "Qty", ...bold },
    ],
    ...sizeSummary(rows).flatMap((group) => [
      ...group.sizes.map(([size, qty]) => [
        styleLabel(group.style),
        size,
        { value: qty, type: Number },
      ]),
      [
        { value: `${styleLabel(group.style)} total`, ...bold },
        "",
        { value: group.total, type: Number, ...bold },
      ],
    ]),
  ];

  await writeXlsxFile(
    [
      {
        data: roster,
        sheet: "Roster",
        columns: [{ width: 34 }, { width: 28 }, { width: 26 }, { width: 14 }, { width: 12 }, { width: 6 }, { width: 18 }],
        stickyRowsCount: 1,
      },
      { data: detailsSheet, sheet: "Order details", columns: [{ width: 22 }, { width: 50 }] },
      { data: summarySheet, sheet: "Size summary", columns: [{ width: 40 }, { width: 14 }, { width: 8 }] },
    ],
  ).toFile(orderFileName(details));
}

export async function downloadTemplate() {
  const example = [
    "Jordan Lee, MD",
    "Chief Resident",
    "General Surgery",
    coatStyles[0]?.code ?? "",
    "L",
    { value: 1, type: Number },
    "",
  ];
  await writeXlsxFile(
    [
      rosterColumns.map((title) => ({ value: title, ...bold })),
      example,
    ],
    {
      sheet: "Roster",
      columns: [{ width: 34 }, { width: 28 }, { width: 26 }, { width: 14 }, { width: 12 }, { width: 6 }, { width: 18 }],
    },
  ).toFile("united-medwear-roster-template.xlsx");
}

// Email bodies are kept short: some mail apps truncate long mailto links, so
// the full roster travels in the downloaded spreadsheet.
export function orderMailto(details: OrderDetails, rows: RosterRow[]) {
  const lines = [
    `Organization: ${details.organization}`,
    `Department / program: ${details.department}`,
    `Contact: ${details.contactName} (${details.contactEmail}${details.contactPhone ? `, ${details.contactPhone}` : ""})`,
    `PO / tag number: ${details.tag || "Not provided"}`,
    `Needed by: ${details.neededBy || "Flexible"}`,
    `Logo: ${details.logoName}, ${details.placement.toLowerCase()}`,
    `Name thread: ${details.thread}`,
    "",
    `${rows.length} people, ${rows.reduce((sum, row) => sum + row.qty, 0)} garments:`,
    ...sizeSummary(rows).map(
      (group) =>
        `${styleLabel(group.style)}: ${group.sizes.map(([size, qty]) => `${size} ×${qty}`).join(", ")}`,
    ),
    "",
    `The full roster is attached (${orderFileName(details)}).`,
    ...(details.notes ? ["", details.notes] : []),
  ];
  const subject = `Group order: ${details.organization || details.department}`;
  return `mailto:${business.quoteEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join("\n"))}`;
}
