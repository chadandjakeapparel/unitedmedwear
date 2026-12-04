import { GarmentDrawing, garments } from "@/components/studio/garments";

// A small lab coat proof for the group order page: the chosen logo at its
// placement and one person's name on the left chest.
export function CoatPreview({
  logoSrc,
  placement,
  name,
  title,
  thread,
}: {
  logoSrc: string;
  placement: string;
  name: string;
  title: string;
  thread: string;
}) {
  const coat = garments[0];
  const spot =
    coat.placements.find((p) => p.label === placement) ?? coat.placements[0];
  const shares = spot.id === "left-chest" && Boolean(name);
  const logoSize = (spot.id === "left-sleeve" ? 2.75 : shares ? 1.6 : 3) * coat.unitsPerInch;
  const nameY = shares ? coat.name.yWithLogo + 6 : coat.name.y;
  const logoY = shares ? nameY - 12 - logoSize / 2 : spot.y;
  const nameSize = Math.min(9, 62 / Math.max(name.length * 0.5, 1));

  return (
    <svg
      aria-label={`Lab coat preview${name ? ` for ${name}` : ""}`}
      className="order-coat"
      role="img"
      viewBox="60 70 300 230"
    >
      <GarmentDrawing dark={false} fill={coat.colors[0].value} garment="lab-coat" />
      <image
        height={logoSize}
        href={logoSrc}
        preserveAspectRatio="xMidYMid meet"
        width={logoSize}
        x={spot.x - logoSize / 2}
        y={logoY - logoSize / 2}
      />
      {name ? (
        <g fill={thread} fontFamily="var(--font-sans)" fontWeight="700" textAnchor="middle">
          <text fontSize={nameSize} x={coat.name.x} y={nameY}>
            {name}
          </text>
          {title ? (
            <text fontSize="5" fontWeight="600" letterSpacing="0.3" x={coat.name.x} y={nameY + 8}>
              {title.toUpperCase()}
            </text>
          ) : null}
        </g>
      ) : null}
    </svg>
  );
}
