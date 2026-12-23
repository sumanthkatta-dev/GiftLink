import type { Metadata, Viewport } from "next";
import { Caveat, Geist_Mono, Instrument_Sans, Instrument_Serif } from "next/font/google";
import { m } from "@/lib/messages";
import { tokens } from "@/lib/tokens";
import "./globals.css";

const sans = Instrument_Sans({ variable: "--font-instrument-sans", subsets: ["latin"] });
const serif = Instrument_Serif({
  variable: "--font-instrument-serif",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
});
const hand = Caveat({ variable: "--font-caveat", subsets: ["latin"], weight: "500", preload: false });
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"], preload: false });

// Link previews need absolute URLs. Vercel's variable is a bare host name, without the scheme.
const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || (vercelHost ? `https://${vercelHost}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: m.meta.title,
  description: m.meta.description,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: tokens.canvas,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable} ${mono.variable} ${hand.variable}`}>
      <body className="min-h-dvh overflow-x-clip">{children}</body>
    </html>
  );
}
