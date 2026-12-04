// Catalog for the group order tool. Values marked CONFIRM are placeholders
// that the business should replace before customers use the page.

// CONFIRM: replace each placeholder with an approved customer logo. Drop the
// file in public/logos/ and update its name and src here.
export const orderLogos = Array.from({ length: 10 }, (_, index) => {
  const number = String(index + 1).padStart(2, "0");
  return {
    id: `logo-${number}`,
    name: `Logo ${number}`,
    src: `/logos/logo-${number}.svg`,
  };
});

// CONFIRM: styles offered for group orders.
export const coatStyles = [
  { code: "7302", label: "Men's lab coat", detail: "WonderWink 7302" },
  { code: "7402", label: "Women's lab coat", detail: "WonderWink 7402" },
];

export const baseSizes = ["XXS", "XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"];
export const fits = ["Regular", "Tall", "Petite"] as const;
export type Fit = (typeof fits)[number];

export const logoPlacements = ["Right chest", "Left chest", "Left sleeve"];

export const rosterColumns = [
  "Name",
  "Second line (title)",
  "Department / residency",
  "Style number",
  "Size",
  "Qty",
  "PO / tag number",
];
