import { ImageResponse } from "next/og";
import { m } from "@/lib/messages";
import { getGift } from "@/lib/store";
import { tokens } from "@/lib/tokens";

export const alt = m.meta.giftImageAlt;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** [left, top, size, colour] of each out-of-focus light in the Christmas picture. */
const LIGHTS = [
  [90, 70, 46, "255,205,120"], [210, 330, 30, "255,150,90"], [120, 500, 70, "255,110,110"],
  [340, 120, 24, "255,232,190"], [300, 440, 52, "255,205,120"], [1060, 90, 62, "255,150,90"],
  [930, 240, 28, "255,232,190"], [1100, 360, 44, "255,205,120"], [860, 470, 66, "255,110,110"],
  [1010, 540, 26, "255,205,120"], [790, 60, 34, "255,150,90"], [420, 40, 38, "255,110,110"],
] as const;

/** The cream card with its red band and gold wax seal. No words and no names. */
function ChristmasPicture() {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: `linear-gradient(180deg, ${tokens.rose}, ${tokens.wine} 50%, ${tokens.wineDeep})`,
      }}
    >
      {LIGHTS.map(([left, top, size, color]) => (
        <div
          key={`${left}-${top}`}
          style={{ display: "flex", position: "absolute", left, top, width: size, height: size, borderRadius: size, background: `rgba(${color},0.22)` }}
        />
      ))}
      <div
        style={{
          display: "flex",
          position: "relative",
          width: 360,
          height: 504,
          borderRadius: 8,
          background: `linear-gradient(135deg, ${tokens.cream}, ${tokens.cream} 50%, ${tokens.creamShade})`,
          transform: "rotate(-4deg)",
          boxShadow: "0 40px 80px rgba(17, 0, 0, 0.55)",
        }}
      >
        <div style={{ display: "flex", position: "absolute", left: 12, top: 12, right: 12, bottom: 12, border: `2px solid ${tokens.gold}`, borderRadius: 4 }} />
        <div
          style={{
            display: "flex",
            position: "absolute",
            left: 0,
            top: 353,
            width: 360,
            height: 60,
            background: `linear-gradient(180deg, ${tokens.redLight}, ${tokens.red} 30%, ${tokens.redDeep})`,
          }}
        />
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            position: "absolute",
            left: 132,
            top: 335,
            width: 96,
            height: 96,
            borderRadius: 96,
            background: tokens.seal,
            boxShadow: `3px 6px 0 ${tokens.sealShadow}`,
          }}
        >
          <div style={{ display: "flex", width: 66, height: 66, borderRadius: 66, background: tokens.sealPress, border: `3px solid ${tokens.sealRim}` }} />
        </div>
      </div>
    </div>
  );
}

const foil = `linear-gradient(135deg, ${tokens.goldDark}, ${tokens.goldLight} 30%, ${tokens.gold} 50%, ${tokens.goldLight} 70%, ${tokens.goldDark})`;

// A closed wrap, and nothing about what's inside.
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if ((await getGift(id))?.occasion) return new ImageResponse(<ChristmasPicture />, size);
  const card = tokens.ivory;
  const cardEdge = tokens.ivoryEdge;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: tokens.canvas,
        }}
      >
        <div
          style={{
            display: "flex",
            width: 330,
            height: 462,
            padding: 22,
            borderRadius: 12,
            background: card,
            transform: "rotate(-4deg)",
            boxShadow: `0 4px 0 ${cardEdge}, 0 40px 80px rgba(0, 0, 0, 0.55)`,
          }}
        >
          <div style={{ display: "flex", flex: 1, padding: 2, background: foil }}>
            <div
              style={{
                display: "flex",
                flex: 1,
                alignItems: "center",
                justifyContent: "center",
                background: card,
              }}
            >
              <div style={{ display: "flex", width: 90, height: 2, background: foil }} />
            </div>
          </div>
        </div>
      </div>
    ),
    size,
  );
}
