import { notFound } from "next/navigation";
import Link from "@/components/Link";
import { ContentForm } from "@/components/admin";
import { Shell } from "@/components/ui";
import { getContent } from "@/lib/cms";
import { DEFAULTS, SECTIONS, isSection } from "@/lib/content";
import { staffPage } from "@/lib/session";

export const metadata = { title: "Edit konten" };
export default async function EditContent({ params }: { params: Promise<{ section: string }> }) {
  const me = await staffPage("content");
  const { section } = await params;
  if (!isSection(section)) notFound();
  return (
    <Shell title={SECTIONS[section].title} staff={me} meta={<><Link href="/ops/content" className="font-semibold text-amber underline underline-offset-4">Konten situs</Link> · {SECTIONS[section].about}</>}>
      <div className="max-w-4xl"><ContentForm id={section} fields={SECTIONS[section].fields} initial={(await getContent(true))[section]} defaults={DEFAULTS[section]} /></div>
    </Shell>
  );
}
