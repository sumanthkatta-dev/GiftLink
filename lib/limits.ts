/** Field length limits, shared by the form and the server-side validation. */
export const LIMITS = {
  url: 2000,
  name: 40,
  note: 280,
  question: 120,
  answer: 60,
  /** Christmas gifts. Their message is stored as the note but may be longer. */
  opening: 40,
  message: 400,
  signOff: 30,
  photos: 5,
  photoText: 80,
  /** Bytes per photo, after the browser has resized and re-encoded it. */
  photoBytes: 250_000,
  /** The longer side of a photo, in pixels. */
  photoEdge: 1280,
} as const;
