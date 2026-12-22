/**
 * The few colours needed outside CSS: the browser's theme colour and the
 * generated link-preview images, which can't read CSS variables.
 * Keep these equal to the matching variables in app/globals.css.
 */
export const tokens = {
  canvas: "#0b0b0d",
  ivory: "#f6f1e6",
  ivoryEdge: "#d3c7ae",
  gold: "#c9a45c",
  goldLight: "#e9d29a",
  goldDark: "#8e6f33",
  wine: "#4a0d18",
  wineDeep: "#2c060e",
  rose: "#7d1b2b",
  cream: "#fbf1df",
  creamShade: "#efdfc3",
  red: "#b3202f",
  redLight: "#d5394a",
  redDeep: "#74101f",
  seal: "#d9a544",
  sealPress: "#c08a30",
  sealShadow: "#8f5d1c",
  sealRim: "#f6d68e",
} as const;
