/**
 * Server-side check of an uploaded photo. The browser already resizes and re-encodes
 * through a canvas, but a request can be made by hand, so nothing is taken on trust.
 */
import "server-only";
import { LIMITS } from "@/lib/limits";

/** Start-of-frame markers, which carry the picture's size. C4, C8 and CC are other things. */
const isFrame = (marker: number) => marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
/** APP1–APP15 (Exif with its GPS position, XMP…) and comments. */
const isMetadata = (marker: number) => (marker >= 0xe1 && marker <= 0xef) || marker === 0xfe;

/**
 * The same JPEG with all metadata removed, or null when the bytes aren't a
 * well-formed JPEG within the size limits.
 */
export function cleanJpeg(bytes: Buffer): Buffer | null {
  if (bytes.length > LIMITS.photoBytes || bytes.length < 4) return null;
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  if (bytes[bytes.length - 2] !== 0xff || bytes[bytes.length - 1] !== 0xd9) return null;

  const kept: Buffer[] = [bytes.subarray(0, 2)];
  let at = 2;
  let sized = false;
  while (at + 4 <= bytes.length) {
    if (bytes[at] !== 0xff) return null;
    const marker = bytes[at + 1];
    const length = bytes.readUInt16BE(at + 2);
    const end = at + 2 + length;
    if (length < 2 || end > bytes.length) return null;

    if (marker === 0xda) {
      // Start of scan: the compressed picture follows, up to the end marker.
      // Anything after the first end marker is not part of the picture.
      const stop = bytes.indexOf(Buffer.from([0xff, 0xd9]), end);
      if (!sized || stop < 0) return null;
      kept.push(bytes.subarray(at, stop + 2));
      return Buffer.concat(kept);
    }
    if (isFrame(marker)) {
      if (length < 7) return null;
      const height = bytes.readUInt16BE(at + 5);
      const width = bytes.readUInt16BE(at + 7);
      if (!width || !height || width > LIMITS.photoEdge || height > LIMITS.photoEdge) return null;
      sized = true;
    }
    if (!isMetadata(marker)) kept.push(bytes.subarray(at, end));
    at = end;
  }
  return null;
}
