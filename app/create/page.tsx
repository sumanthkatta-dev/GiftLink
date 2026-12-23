import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { SiteHeader } from "@/components/Brand";
import { ChristmasForm } from "@/components/christmas/ChristmasForm";
import { CreateForm } from "@/components/CreateForm";
import { OccasionPicker } from "@/components/OccasionPicker";
import { m } from "@/lib/messages";
import { preview } from "@/lib/preview";

export const metadata: Metadata = preview({
  title: m.meta.createTitle,
  description: m.meta.createDescription,
  path: "/create",
  picture: "christmas",
});

type Props = PageProps<"/create">;

function Frame({ children }: { children?: ReactNode }) {
  return (
    <div className="min-h-dvh">
      <SiteHeader />
      <main className="mx-auto max-w-[1040px] px-5 pb-20 pt-10 sm:px-6">{children ?? <div className="min-h-64" />}</main>
    </div>
  );
}

/** `?for=` picks the form. Anything else shows the picker. */
async function Create({ searchParams }: Pick<Props, "searchParams">) {
  const { for: kind } = await searchParams;
  // The Christmas theme covers the whole page, header included, so the form draws both.
  if (kind === "christmas") return <ChristmasForm header={<SiteHeader />} />;
  return <Frame>{kind === "link" ? <CreateForm /> : <OccasionPicker />}</Frame>;
}

export default function CreatePage({ searchParams }: Props) {
  return (
    <Suspense fallback={<Frame />}>
      <Create searchParams={searchParams} />
    </Suspense>
  );
}
