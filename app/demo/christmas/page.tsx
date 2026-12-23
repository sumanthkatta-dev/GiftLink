import type { Metadata } from "next";
import { Demo } from "@/components/christmas/Demo";
import { m } from "@/lib/messages";
import { preview } from "@/lib/preview";

export const metadata: Metadata = preview({
  title: m.demo.pageTitle,
  description: m.demo.pageDescription,
  path: "/demo/christmas",
  picture: "christmas",
});

export default function ChristmasDemoPage() {
  return <Demo />;
}
