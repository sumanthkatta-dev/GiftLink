import type { Metadata } from "next";
import { Demo } from "@/components/christmas/Demo";
import { m } from "@/lib/messages";

export const metadata: Metadata = { title: m.demo.pageTitle, description: m.demo.pageDescription };

export default function ChristmasDemoPage() {
  return <Demo />;
}
