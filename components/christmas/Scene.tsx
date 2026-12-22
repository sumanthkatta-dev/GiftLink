"use client";

import { useEffect, useImperativeHandle, useRef, type ReactNode, type Ref } from "react";

export interface SceneHandle {
  /** A burst of gold from the middle of this element. */
  sparks(from: Element): void;
}

interface Flake {
  /** 0 and 1 fall behind the content; 2 is the big soft flake in front of it. */
  depth: number;
  kind: number;
  x: number;
  y: number;
  size: number;
  speed: number;
  alpha: number;
  angle: number;
  spin: number;
  phase: number;
  fade?: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  age: number;
  size: number;
}

const R = (a: number, b: number) => a + Math.random() * (b - a);

/** A six-armed snowflake, drawn once and then stamped. `soft` is blurred, for the near ones. */
function sprite(kind: number, soft: boolean, color: string) {
  const size = soft ? 160 : 44;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const x = canvas.getContext("2d")!;
  x.translate(size / 2, size / 2);
  x.scale(size / 96, size / 96);
  x.strokeStyle = color;
  x.lineCap = "round";
  x.lineWidth = soft ? 5 : 4.6;
  if (soft) {
    x.shadowColor = color;
    x.shadowBlur = 12;
    x.globalAlpha = 0.55;
  }
  const barbs = [[[16, 9], [28, 11]], [[12, 7], [22, 13], [33, 7]], [[20, 14], [34, 6]]][kind];
  for (let i = 0; i < 6; i++) {
    x.rotate(Math.PI / 3);
    x.beginPath();
    x.moveTo(0, 0);
    x.lineTo(0, -40);
    for (const [a, l] of barbs) {
      x.moveTo(-l * 0.8, -a - l * 0.7);
      x.lineTo(0, -a);
      x.lineTo(l * 0.8, -a - l * 0.7);
    }
    if (kind === 2) {
      x.moveTo(0, -10);
      x.lineTo(8.7, -5);
    }
    x.stroke();
  }
  return canvas;
}

/** The blurred, enlarged copy of a photo that sits behind the page. */
async function blurred(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  let drawn: CanvasImageSource = image;
  let result = "";
  for (const n of [14, 40, 120, 320]) {
    const canvas = document.createElement("canvas");
    canvas.width = n;
    canvas.height = n * 1.4;
    const x = canvas.getContext("2d")!;
    x.imageSmoothingQuality = "high";
    x.drawImage(drawn, 0, 0, canvas.width, canvas.height);
    drawn = canvas;
    if (n === 320) result = canvas.toDataURL("image/jpeg", 0.8);
  }
  return result;
}

/**
 * The Christmas theme: wine red, fairy lights and falling snow behind whatever it holds.
 * With reduced motion the lights stay and nothing falls.
 */
export function Scene({
  children,
  reading = false,
  photo = null,
  paused = false,
  ref,
}: {
  children: ReactNode;
  /** No big flakes drift over the words while this is true. */
  reading?: boolean;
  /** Shown softly behind the page. */
  photo?: string | null;
  /** Nothing is drawn while true: the scene is off screen. */
  paused?: boolean;
  ref?: Ref<SceneHandle>;
}) {
  const lightsRef = useRef<HTMLCanvasElement>(null);
  const skyRef = useRef<HTMLCanvasElement>(null);
  const frontRef = useRef<HTMLCanvasElement>(null);
  const firstLayer = useRef<HTMLDivElement>(null);
  const secondLayer = useRef<HTMLDivElement>(null);
  const shown = useRef(0);
  const sparks = useRef<Spark[]>([]);
  const readingRef = useRef(reading);
  const pausedRef = useRef(paused);
  useEffect(() => {
    readingRef.current = reading;
    pausedRef.current = paused;
  }, [reading, paused]);

  useImperativeHandle(
    ref,
    () => ({
      sparks(from) {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const box = from.getBoundingClientRect();
        for (let i = 0; i < 46; i++) {
          const a = R(0, 6.28);
          const v = R(60, 330);
          sparks.current.push({
            x: box.left + box.width / 2,
            y: box.top + box.height * 0.45,
            vx: Math.cos(a) * v,
            vy: Math.sin(a) * v - 120,
            life: R(1.2, 2.6),
            age: 0,
            size: R(1.4, 3.6),
          });
        }
      },
    }),
    [],
  );

  useEffect(() => {
    const lights = lightsRef.current!;
    const sky = skyRef.current!;
    const front = frontRef.current!;
    const css = getComputedStyle(sky);
    const v = (name: string) => css.getPropertyValue(`--xm-${name}`).trim();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const snow = v("snow");
    const crisp = [0, 1, 2].map((k) => sprite(k, false, snow));
    const soft = [0, 1, 2].map((k) => sprite(k, true, snow));
    let width = 0;
    let height = 0;
    let dpr = 1;
    let flakes: Flake[] = [];
    let frame = 0;
    let last = 0;

    const flake = (depth: number, y: number): Flake => ({
      depth,
      kind: (Math.random() * 3) | 0,
      x: R(0, width),
      y,
      size: [R(9, 13), R(15, 23), R(38, 62)][depth],
      speed: [R(16, 24), R(28, 42), R(60, 85)][depth],
      alpha: [0.55, 0.85, 0.42][depth],
      angle: R(0, 6),
      spin: R(-0.5, 0.5),
      phase: R(0, 6),
    });

    /** Out-of-focus bulbs and the two strings of fairy lights. They don't move. */
    function drawLights() {
      const x = lights.getContext("2d")!;
      let seed = 11;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const colors = [v("bulb-1"), v("bulb-2"), v("bulb-3"), v("bulb-4")];
      const wire = v("wire");
      // A stylesheet that hasn't arrived leaves these empty; drawing with them would throw.
      if (!colors.every(Boolean)) return;
      for (let i = 0; i < 22; i++) {
        const r = 18 + rnd() * 52;
        const px = rnd() * width;
        const py = height * (0.04 + rnd() * 0.9);
        const c = colors[(rnd() * 4) | 0];
        const a = 0.05 + rnd() * 0.1;
        const g = x.createRadialGradient(px, py, 0, px, py, r);
        g.addColorStop(0, `rgba(${c},${a})`);
        g.addColorStop(0.82, `rgba(${c},${a * 1.15})`);
        g.addColorStop(1, `rgba(${c},0)`);
        x.fillStyle = g;
        x.fillRect(px - r, py - r, 2 * r, 2 * r);
      }
      const strings = Math.max(2, Math.round(width / 330));
      const L = width / strings;
      x.strokeStyle = wire;
      x.lineWidth = 2;
      for (let s = 0; s < strings; s++) {
        x.beginPath();
        x.moveTo(s * L, -4);
        x.quadraticCurveTo((s + 0.5) * L, 92, (s + 1) * L, -4);
        x.stroke();
        for (let j = 1; j < 8; j++) {
          const t = j / 8;
          const px = (s + t) * L;
          const py = -4 * (1 - t) ** 2 + 184 * t * (1 - t) - 4 * t * t;
          const c = colors[(j + s) % 4];
          const g = x.createRadialGradient(px, py + 8, 0, px, py + 8, 30);
          g.addColorStop(0, `rgba(${c},.6)`);
          g.addColorStop(1, `rgba(${c},0)`);
          x.fillStyle = g;
          x.fillRect(px - 30, py - 22, 60, 60);
          x.fillStyle = `rgb(${c})`;
          x.beginPath();
          x.ellipse(px, py + 9, 3.6, 6, 0, 0, 7);
          x.fill();
          x.fillStyle = wire;
          x.fillRect(px - 2.2, py, 4.4, 4.5);
        }
      }
    }

    function resize() {
      const wide = window.innerWidth !== width;
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      for (const canvas of [sky, front, lights]) {
        canvas.width = width * dpr;
        canvas.height = height * dpr;
        canvas.getContext("2d")!.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      // A phone's address bar changes only the height: keep the flakes where they are then.
      if (wide) {
        const n = Math.min(1.6, (width * height) / 330000);
        flakes = [...Array((18 * n) | 0).fill(0), ...Array((12 * n) | 0).fill(1), ...Array(4).fill(2)].map((depth) =>
          flake(depth, R(0, height)),
        );
      }
      drawLights();
    }

    function draw(now: number) {
      const dt = Math.min(0.05, (now - last) / 1000 || 0);
      last = now;
      if (pausedRef.current) {
        frame = requestAnimationFrame(draw);
        return;
      }
      const behind = sky.getContext("2d")!;
      const above = front.getContext("2d")!;
      behind.clearRect(0, 0, width, height);
      above.clearRect(0, 0, width, height);
      const quiet = readingRef.current;
      for (const f of flakes) {
        f.y += f.speed * dt;
        f.phase += dt * 0.7;
        f.x += Math.sin(f.phase) * 12 * dt;
        f.angle += f.spin * dt;
        if (f.y > height + f.size) {
          if (f.depth === 2 && quiet) continue;
          Object.assign(f, flake(f.depth, -f.size), { fade: f.fade });
        }
        const x = f.depth === 2 ? above : behind;
        if (f.depth === 2) f.fade = Math.max(0, Math.min(1, (f.fade ?? 1) + (quiet ? -dt : dt)));
        x.globalAlpha = f.alpha * (f.fade ?? 1);
        x.translate(f.x, f.y);
        x.rotate(f.angle);
        x.drawImage((f.depth === 2 ? soft : crisp)[f.kind], -f.size / 2, -f.size / 2, f.size, f.size);
        x.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      above.fillStyle = v("spark");
      sparks.current = sparks.current.filter((s) => (s.age += dt) < s.life);
      for (const s of sparks.current) {
        s.vy += 170 * dt;
        s.vx *= 1 - dt * 0.9;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        above.globalAlpha = 1 - s.age / s.life;
        above.beginPath();
        above.arc(s.x, s.y, s.size, 0, 7);
        above.fill();
      }
      behind.globalAlpha = above.globalAlpha = 1;
      frame = requestAnimationFrame(draw);
    }

    function start() {
      cancelAnimationFrame(frame);
      sparks.current = [];
      for (const canvas of [sky, front]) canvas.getContext("2d")!.clearRect(0, 0, width, height);
      last = 0;
      if (!reduced.matches) frame = requestAnimationFrame(draw);
    }

    resize();
    start();
    window.addEventListener("resize", resize);
    reduced.addEventListener("change", start);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      reduced.removeEventListener("change", start);
    };
  }, []);

  useEffect(() => {
    const layers = [firstLayer.current, secondLayer.current];
    if (!photo) {
      for (const layer of layers) layer?.removeAttribute("data-on");
      return;
    }
    let cancelled = false;
    blurred(photo).then(
      (url) => {
        if (cancelled) return;
        shown.current ^= 1;
        const next = layers[shown.current];
        if (!next) return;
        next.style.backgroundImage = `linear-gradient(var(--xm-veil-top), var(--xm-veil)), url(${url})`;
        next.setAttribute("data-on", "");
        layers[shown.current ^ 1]?.removeAttribute("data-on");
      },
      () => {},
    );
    return () => {
      cancelled = true;
    };
  }, [photo]);

  return (
    <div className="xmas">
      <div className="xm-wash" aria-hidden="true" />
      <div ref={firstLayer} className="xm-bg" aria-hidden="true" />
      <div ref={secondLayer} className="xm-bg" aria-hidden="true" />
      <canvas ref={lightsRef} className="xm-layer" aria-hidden="true" />
      <canvas ref={skyRef} className="xm-layer" aria-hidden="true" />
      {children}
      <canvas ref={frontRef} className="xm-layer xm-front" aria-hidden="true" />
    </div>
  );
}
