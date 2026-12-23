/** The title, description and picture that link previews (WhatsApp and others) show. */
import type { Metadata } from "next";
import { m } from "@/lib/messages";

// Drawn ahead of time and kept in public/og/. No words, no names.
const PICTURES = {
  christmas: { url: "/og/christmas.png", alt: m.meta.christmasImageAlt },
  link: { url: "/og/link.png", alt: m.meta.giftImageAlt },
};

export function preview({
  title,
  description,
  path,
  picture,
}: {
  title: string;
  description: string;
  path: string;
  picture: keyof typeof PICTURES;
}): Metadata {
  const images = [{ ...PICTURES[picture], width: 1200, height: 630, type: "image/png" }];
  return {
    title,
    description,
    openGraph: { title, description, type: "website", siteName: m.brand, url: path, images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}
