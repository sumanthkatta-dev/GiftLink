/**
 * The Christmas card: a cream cover with greenery, a red band and a gold wax seal,
 * and the message inside. Its motion lives in app/christmas.css.
 */
import type { CSSProperties, ReactNode } from "react";
import { m } from "@/lib/messages";

export type CardPhase = "closed" | "breaking" | "open";

export interface CardInside {
  opening: string | null;
  message: string;
  signOff: string | null;
}

/* The greenery is drawn once, from a fixed seed, so the server and browser draw the same thing. */
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const pine = "var(--xm-pine)";
const sprigs = (
  [
    [-8, 6, 28, 17], [14, -4, 48, 15], [-6, 26, 8, 14], [46, -6, 30, 13], [208, 6, 152, 17],
    [186, -4, 132, 15], [206, 26, 172, 14], [154, -6, 150, 13], [70, -6, 62, 9], [130, -6, 118, 9],
  ] as const
).map(([x, y, angle, n]) => ({
  transform: `translate(${x} ${y}) rotate(${angle})`,
  stem: `M0 0h${n * 4.2 + 6}`,
  needles: Array.from({ length: n }, (_, i) => {
    const l = 11 * (1 - (i / n) * 0.55);
    return [-1, 1].map((side) => ({
      d: `M${(i * 4.2).toFixed(1)} 0l${(l * 0.75).toFixed(2)} ${(side * l).toFixed(2)}`,
      color: rnd() > 0.5 ? pine : "var(--xm-pine-light)",
    }));
  }).flat(),
}));

const BALLS = [
  [50, 68, 10, "var(--xm-berry)", "var(--xm-berry-dark)"],
  [148, 62, 8, "var(--xm-gold)", "var(--xm-gold-deep)"],
  [100, 48, 6.5, "var(--xm-berry)", "var(--xm-berry-dark)"],
] as const;
const BERRIES = [[28, 38], [33, 42], [168, 34], [173, 39], [92, 16], [98, 20]] as const;

const fill = (color: string): CSSProperties => ({ fill: color });

function Greenery() {
  return (
    <svg viewBox="0 0 200 280" aria-hidden="true">
      {sprigs.map((sprig) => (
        <g key={sprig.transform} transform={sprig.transform} strokeWidth="1.5" strokeLinecap="round" fill="none">
          <path d={sprig.stem} style={{ stroke: "var(--xm-twig)" }} />
          {sprig.needles.map((needle) => (
            <path key={needle.d} d={needle.d} style={{ stroke: needle.color }} />
          ))}
        </g>
      ))}
      {BALLS.map(([x, y, r, light, dark]) => (
        <g key={`${x}-${y}`}>
          <path d={`M${x} ${y - r - 26}V${y - r}`} style={{ stroke: "var(--xm-gold-dark)" }} strokeWidth=".7" />
          <circle cx={x} cy={y} r={r} style={fill(light)} />
          <path d={`M${x} ${y - r}a${r} ${r} 0 0 1 0 ${2 * r}a${r * 1.5} ${r * 1.5} 0 0 0 0-${2 * r}`} style={fill(dark)} />
          <circle cx={x - r * 0.35} cy={y - r * 0.35} r={r * 0.2} fill="white" opacity=".6" />
          <path d={`M${x - 2.4} ${y - r - 2.5}h4.8v3.5h-4.8z`} style={fill("var(--xm-gold-dark)")} />
        </g>
      ))}
      {BERRIES.map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <circle cx={x} cy={y} r="3.2" style={fill("var(--xm-berry)")} />
          <circle cx={x - 1} cy={y - 1} r=".9" fill="white" opacity=".6" />
        </g>
      ))}
    </svg>
  );
}

/** The wavy edge of the pressed wax. */
const waxEdge =
  Array.from({ length: 49 }, (_, i) => {
    const a = (i / 48) * 6.2832;
    const r = 47 + 2.6 * Math.sin(a * 5 + 1) + 1.8 * Math.sin(a * 9);
    return `${i ? "L" : "M"}${(50 + r * Math.cos(a)).toFixed(1)} ${(50 + r * Math.sin(a)).toFixed(1)}`;
  }).join("") + "Z";

function Wax({ letter }: { letter: string }) {
  const serif: CSSProperties = { fontFamily: "var(--font-serif)" };
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <path d={waxEdge} style={fill("var(--xm-wax-shadow)")} transform="translate(1.5 3)" />
      <path d={waxEdge} style={fill("var(--xm-wax)")} />
      <circle cx="50" cy="50" r="35" style={fill("var(--xm-wax-press)")} />
      <path d="M50 15a35 35 0 0 1 0 70a37 37 0 0 0 0-70" style={fill("var(--xm-gold-dark)")} />
      <circle cx="50" cy="50" r="35" fill="none" style={{ stroke: "var(--xm-wax-rim)" }} strokeWidth="1.6" />
      <path d="M14 40Q22 16 46 9" style={{ stroke: "var(--xm-wax-glint)" }} strokeWidth="4" fill="none" strokeLinecap="round" />
      <text x="51" y="67" textAnchor="middle" fontSize="48" style={{ ...serif, ...fill("var(--xm-wax-ink)") }}>
        {letter}
      </text>
      <text x="50" y="66" textAnchor="middle" fontSize="48" style={{ ...serif, ...fill("var(--xm-wax-light)") }}>
        {letter}
      </text>
    </svg>
  );
}

/** Steps the name down so that even 40 characters stay above the band. */
const nameSize = (name: string) => (name.length > 26 ? "xl" : name.length > 16 ? "l" : name.length > 8 ? "m" : undefined);

export function XmasCard({
  receiverName,
  senderName,
  phase = "closed",
  inside,
  children,
}: {
  receiverName: string;
  senderName: string;
  phase?: CardPhase;
  /** Only known after the reveal. */
  inside?: CardInside | null;
  children?: ReactNode;
}) {
  const letter = ([...senderName.trim()][0] ?? "G").toUpperCase();
  const wax = <Wax letter={letter} />;
  return (
    <div className="xm-card" data-phase={phase}>
      {inside && (
        <div className="xm-inside">
          {inside.opening && <p className="xm-opening">{inside.opening}</p>}
          <p className="xm-message" data-long={inside.message.length > 190 ? "" : undefined}>
            {inside.message}
          </p>
          <div>
            {inside.signOff && <p className="xm-signoff">{inside.signOff}</p>}
            <p className="xm-signature">{senderName}</p>
          </div>
        </div>
      )}
      <div className="xm-cover" aria-hidden="true">
        <Greenery />
        <div className="xm-for">
          <i>{m.gift.cardFor}</i>
          <b data-size={nameSize(receiverName)}>{receiverName}</b>
        </div>
        <div className="xm-band xm-band-l" />
        <div className="xm-band xm-band-r" />
        <div className="xm-seal">
          <div className="xm-seal-a">{wax}</div>
          <div className="xm-seal-b">{wax}</div>
        </div>
      </div>
      {children}
    </div>
  );
}
