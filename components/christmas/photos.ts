/** Shrinks a chosen photo in the browser before it is sent. */
import { LIMITS } from "@/lib/limits";

function load(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });
}

/**
 * A JPEG no larger than 1280px and 250 KB. Drawing through a canvas keeps only the
 * picture, so location and camera data are left behind. Throws when the file isn't a picture.
 */
export async function shrinkPhoto(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new Error("Not an image");
  const source = URL.createObjectURL(file);
  try {
    const image = await load(source);
    const longest = Math.max(image.naturalWidth, image.naturalHeight);
    if (!longest) throw new Error("Empty image");
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d")!;
    // Lower the quality first; only a very busy picture also has to get smaller.
    for (let edge = Math.min(LIMITS.photoEdge, longest); edge >= 160; edge = Math.floor(edge * 0.8)) {
      canvas.width = Math.max(1, Math.round((image.naturalWidth * edge) / longest));
      canvas.height = Math.max(1, Math.round((image.naturalHeight * edge) / longest));
      context.fillStyle = "white"; // JPEG has no transparency; without this it turns black.
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.85, 0.75, 0.65, 0.55, 0.45]) {
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
        if (blob && blob.size <= LIMITS.photoBytes) return blob;
      }
    }
    throw new Error("Could not make the photo small enough");
  } finally {
    URL.revokeObjectURL(source);
  }
}
