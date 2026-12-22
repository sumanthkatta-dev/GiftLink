/**
 * The Christmas card's sound, ported from the approved prototype.
 *
 * Every note is mixed into one finished track before it's needed, so the tap only has to
 * press play. Building notes live, while the card animates, made the start stutter.
 */
import type { SongId } from "@/lib/songs";

const SR = 32000;

/* ------------------------------------------------------------- Instruments */

type Partials = [pitchMultiple: number, loudness: number, length: number][];

const cache = new Map<string, Float32Array>();
function make(key: string, build: () => Float32Array) {
  let sound = cache.get(key);
  if (!sound) cache.set(key, (sound = build()));
  return sound;
}

/** One struck note. */
const note = (f: number, dec: number, parts: Partials) =>
  make([f, dec, parts].join(), () => {
    const o = new Float32Array((dec * SR) | 0);
    for (const [m, l, d] of parts) {
      const w = (2 * Math.PI * f * m) / SR;
      const n = Math.min(o.length, (dec * d * SR) | 0);
      const k = Math.exp(-8 / n);
      let e = l;
      if (f * m > SR * 0.45) continue;
      for (let i = 0; i < n; i++) {
        o[i] += Math.sin(w * i) * e * Math.min(1, i / 160) * Math.min(1, (n - i) / 300);
        e *= k;
      }
    }
    return o;
  });

/** Noise through a band filter: paper, wax and sleigh bells. */
const puff = (f: number, q: number, len: number, fall: 0 | 1) =>
  make([f, q, len, fall].join(), () => {
    const n = (len * SR) | 0;
    const o = new Float32Array(n);
    const w = (2 * Math.PI * f) / SR;
    const al = Math.sin(w) / (2 * q);
    const a0 = 1 + al;
    const b0 = al / a0;
    const a1 = (-2 * Math.cos(w)) / a0;
    const a2 = (1 - al) / a0;
    let x1 = 0;
    let x2 = 0;
    let y1 = 0;
    let y2 = 0;
    for (let i = 0; i < n; i++) {
      const x = (Math.random() * 2 - 1) * (fall ? Math.min(1, i / 60) * Math.exp((-i / n) * 6) : Math.sin((Math.PI * i) / n));
      const y = b0 * (x - x2) - a1 * y1 - a2 * y2;
      x2 = x1;
      x1 = x;
      y2 = y1;
      y1 = y;
      o[i] = y;
    }
    return o;
  });

function put(mix: Float32Array, o: Float32Array, at: number, gain: number) {
  const s = Math.round(at * SR);
  const n = Math.min(o.length, mix.length - s);
  for (let i = 0; i < n; i++) mix[s + i] += o[i] * gain;
}

/* ------------------------------------------------------------------ Mixing */

/** Mixing hands the screen back every few milliseconds, so the snow stays smooth. */
const SLICE_MS = 8;
const BLOCK = 4096;
let sliceStart = 0;
async function breathe() {
  if (performance.now() - sliceStart < SLICE_MS) return;
  await new Promise((resolve) => setTimeout(resolve));
  sliceStart = performance.now();
}

/** Runs `step` over 0..n in blocks, breathing between them. */
async function inBlocks(n: number, step: (from: number, to: number) => void) {
  for (let from = 0; from < n; from += BLOCK) {
    step(from, Math.min(n, from + BLOCK));
    await breathe();
  }
}

/** A small room echo: four loops and two smoothers a side. */
async function room(d: Float32Array, off: number) {
  const n = d.length;
  const o = new Float32Array(n);
  for (const z of [1187, 1361, 1493, 1627]) {
    const L = z + off;
    const b = new Float32Array(L);
    let k = 0;
    let lp = 0;
    await inBlocks(n, (from, to) => {
      for (let i = from; i < to; i++) {
        const y = b[k];
        lp += (y - lp) * 0.6;
        b[k] = d[i] + lp * 0.78;
        o[i] += y * 0.25;
        if (++k === L) k = 0;
      }
    });
  }
  for (const L of [241 + off, 83 + off]) {
    const b = new Float32Array(L);
    let k = 0;
    await inBlocks(n, (from, to) => {
      for (let i = from; i < to; i++) {
        const y = b[k];
        const x = o[i] + y * 0.5;
        b[k] = x;
        o[i] = y - x * 0.5;
        if (++k === L) k = 0;
      }
    });
  }
  return o;
}

/* ------------------------------------------------------------------- Songs */

const N = (s: number) => 440 * 2 ** ((s - 69) / 12);
/** Carols, all public domain. Notes are [midi, beats]; one chord a bar. q = seconds a beat. */
const p = (t: string) => t.split(" ").map((x) => x.split(":").map(Number) as [number, number]);
const JA =
  "76:1 76:1 76:2 76:1 76:1 76:2 76:1 79:1 72:1.5 74:.5 76:4 77:1 77:1 77:1.5 77:.5 77:1 76:1 76:1 76:.5 76:.5 ";

interface Song {
  q: number;
  bar: number;
  bells: boolean;
  parts: [[number, number][], string][];
}

const SONGS: Record<Exclude<SongId, "none">, Song> = {
  jingle: {
    q: 0.29,
    bar: 4,
    bells: true,
    parts: [
      [p(JA + "76:1 74:1 74:1 76:1 74:2 79:2 " + JA + "79:1 79:1 77:1 74:1 72:4"), "CCCCFCDGCCCCFCGC"],
      [
        p(
          "67:1 76:1 74:1 72:1 67:3 67:.5 67:.5 67:1 76:1 74:1 72:1 69:4 69:1 77:1 76:1 74:1 71:4 79:1 79:1 77:1 74:1 76:4 67:1 76:1 74:1 72:1 67:4 67:1 76:1 74:1 72:1 69:3 69:1 69:1 77:1 76:1 74:1 79:1 79:1 79:1 79:1 81:1 79:1 77:1 74:1 72:2 79:2",
        ),
        "CCCFFGGCCCCFFGGC",
      ],
    ],
  },
  wish: {
    q: 0.4,
    bar: 3,
    bells: true,
    parts: [
      [
        p(
          "72:1 72:.5 74:.5 72:.5 71:.5 69:1 69:1 69:1 74:1 74:.5 76:.5 74:.5 72:.5 71:1 67:1 67:1 76:1 76:.5 77:.5 76:.5 74:.5 72:1 69:1 67:.5 67:.5 69:1 74:1 71:1 72:2 67:1",
        ),
        "CFDGCFGC",
      ],
    ],
  },
  silent: {
    q: 0.6,
    bar: 3,
    bells: false,
    parts: [
      [
        p(
          "67:1.5 69:.5 67:1 64:3 67:1.5 69:.5 67:1 64:3 74:2 74:1 71:3 72:2 72:1 67:3 69:2 69:1 72:1.5 71:.5 69:1 67:1.5 69:.5 67:1 64:3 69:2 69:1 72:1.5 71:.5 69:1 67:1.5 69:.5 67:1 64:3 74:2 74:1 77:1.5 74:.5 71:1 72:3 76:3 72:1 67:1 64:1 67:1.5 65:.5 62:1 60:6",
        ),
        "CCCCGGCCFFCCFFCCGGCCCGCC",
      ],
    ],
  },
};

const CHORDS: Record<string, [number, number, number]> = { C: [48, 64, 67], F: [53, 65, 69], G: [55, 62, 71], D: [50, 66, 69] };
const PURE: Partials = [[1, 1, 1]];
const BOX: Partials = [[1, 1, 1], [3.01, 0.14, 0.35]];
const BODY: Partials = [[1, 1, 1], [2, 0.25, 0.5]];
const BASS: Partials = [[1, 1, 1], [2, 0.4, 0.6]];

function sleigh(mix: Float32Array, at: number, v: number) {
  put(mix, puff(5200, 9, 0.13, 1), at, v * 2);
  put(mix, puff(7900, 9, 0.13, 1), at, v * 2);
}

export interface Track {
  wet: Float32Array[];
  /** Seconds of opening sounds and count-in before the song. */
  lead: number;
  /** Length of one time through the song. 0 for "No song", which doesn't loop. */
  once: number;
}

/**
 * The track: seal and paper sounds, a count-in on the song's own beat, the song, then the song
 * again. Only the second copy loops, so the notes still ringing at the join always match.
 */
export async function mixTrack(id: SongId): Promise<Track> {
  const song = id === "none" ? null : SONGS[id];
  const lead = song ? Math.ceil(1.6 / song.q) * song.q : 1.2;
  const once = song ? song.parts.reduce((s, part) => s + part[1].length * song.bar * song.q, 0) : 0;
  const mix = new Float32Array(Math.ceil((song ? lead + 2 * once : 5) * SR));
  sliceStart = performance.now();

  if (song) {
    const { q, bar, bells, parts } = song;
    for (let c = 0, t = lead; c < parts.length * 2; c++) {
      const [notes, chords] = parts[c % parts.length];
      let a = t;
      for (const [n, b] of notes) {
        put(mix, note(N(n + 12), Math.max(1.1, b * q * 1.6), BOX), a, 0.26);
        put(mix, note(N(n), Math.max(0.9, b * q * 1.4), BODY), a, 0.13);
        a += b * q;
        await breathe();
      }
      for (let i = 0; i < chords.length; i++) {
        for (let j = 0; j < bar; j++) {
          const y = t + (i * bar + j) * q;
          const [lo, m, u] = CHORDS[chords[i]];
          if (!j || (bar === 4 && j === 2)) put(mix, note(N(lo), 1.1, BASS), y, 0.17);
          else {
            put(mix, note(N(m), 0.6, PURE), y, 0.055);
            put(mix, note(N(u), 0.6, PURE), y, 0.055);
          }
          if (bells) {
            sleigh(mix, y, j ? 0.1 : 0.17);
            if (bar === 4) sleigh(mix, y + q / 2, 0.05);
          }
          await breathe();
        }
      }
      t += chords.length * bar * q;
    }
    if (bells) for (let i = 4; i; i--) sleigh(mix, lead - i * q, 0.07 + 0.02 * (4 - i));
  } else {
    for (const [m, d] of [[72, 0], [76, 0.12], [79, 0.24], [84, 0.36]]) put(mix, note(N(m + 12), 2.6, BOX), lead + d, 0.24);
  }

  put(mix, puff(2200, 1.2, 0.05, 1), 0.02, 0.45);
  put(mix, puff(850, 1.2, 0.09, 1), 0.08, 0.45);
  put(mix, note(170, 0.12, PURE), 0.02, 0.2);
  put(mix, puff(1300, 1, 0.55, 0), 0.52, 0.07);

  const wet = [await room(mix, 0), await room(mix, 23)];
  let peak = 0;
  await inBlocks(mix.length, (from, to) => {
    for (let i = from; i < to; i++) peak = Math.max(peak, Math.abs(mix[i]) + Math.abs(wet[0][i]) * 0.3);
  });
  const g = 1.15 / peak;
  for (const w of wet) {
    await inBlocks(w.length, (from, to) => {
      for (let i = from; i < to; i++) w[i] = 0.85 * Math.tanh((mix[i] + w[i] * 0.3) * g);
    });
  }
  return { wet, lead, once };
}

/* ------------------------------------------------------------------ Player */

interface Ready {
  buffer: AudioBuffer;
  lead: number;
  once: number;
}

const tracks = new Map<SongId, Promise<Ready>>();

/** Mixes a song ahead of time. Safe to call again: each song is mixed once. */
export function prepare(id: SongId): Promise<Ready> {
  let ready = tracks.get(id);
  if (!ready) {
    ready = mixTrack(id).then(({ wet, lead, once }) => {
      const buffer = new AudioBuffer({ numberOfChannels: 2, length: wet[0].length, sampleRate: SR });
      wet.forEach((data, channel) => buffer.getChannelData(channel).set(data));
      return { buffer, lead, once };
    });
    ready.catch(() => tracks.delete(id));
    tracks.set(id, ready);
  }
  return ready;
}

let context: AudioContext | null = null;
let volume: GainNode | null = null;
let source: AudioBufferSourceNode | null = null;
let muted = false;
/** Raised by every start and stop, so a track that finishes mixing late doesn't play uninvited. */
let ticket = 0;

/** Must run inside a tap the first time: browsers only let audio begin from one. */
function audio(): Promise<void> | null {
  try {
    // iPhone: play even with the ring switch on silent.
    (navigator as Navigator & { audioSession?: { type: string } }).audioSession!.type = "playback";
  } catch {
    // Only Safari has it.
  }
  if (!context) {
    const Context =
      window.AudioContext ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Context) return null;
    context = new Context();
    volume = context.createGain();
    volume.gain.value = muted ? 0 : 1;
    volume.connect(context.destination);
    document.addEventListener("visibilitychange", () => void (document.hidden ? context?.suspend() : context?.resume()));
    window.addEventListener("pagehide", stopMusic);
  }
  return context.resume();
}

/**
 * Plays a song, stopping any other. Call inside a tap.
 * "open" plays the opening sounds first; "song" goes straight to the song.
 */
export async function playMusic(id: SongId, from: "open" | "song") {
  stopMusic();
  const mine = ticket;
  const tapped = performance.now();
  try {
    const resumed = audio();
    if (!context || !volume) return;
    const [track] = await Promise.all([prepare(id), resumed]);
    if (mine !== ticket) return;
    source = context.createBufferSource();
    source.buffer = track.buffer;
    if (track.once) {
      source.loop = true;
      source.loopStart = track.lead + track.once;
      source.loopEnd = track.lead + 2 * track.once;
    }
    source.connect(volume);
    // If the mix took a while, the seal has already broken: skip its sounds.
    const late = performance.now() - tapped > 500;
    source.start(context.currentTime + 0.05, from === "song" || late ? track.lead : 0);
  } catch {
    // Sound is a nicety. If the browser refuses, carry on silently.
  }
}

export function stopMusic() {
  ticket++;
  if (!source) return;
  try {
    source.stop();
  } catch {
    // Already stopped.
  }
  source.disconnect();
  source = null;
}

export function isMuted() {
  return muted;
}

export function setMuted(value: boolean) {
  muted = value;
  if (context && volume) volume.gain.setTargetAtTime(muted ? 0 : 1, context.currentTime, 0.05);
}
