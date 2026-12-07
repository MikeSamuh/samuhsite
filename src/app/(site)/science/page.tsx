import type { Metadata } from "next";
import { getContent, getPageContent } from "@/lib/content/content";
import { SitePage } from "@/components/site/Site";
import { JsonLd } from "@/components/site/JsonLd";
import { faqLd, pageMeta } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  // the title and description are the admin's (process, Search and sharing)
  const { meta } = await getPageContent("process");
  return pageMeta({ title: meta.title, description: meta.description, path: "/science" });
}

export default async function SciencePage() {
  const { process, global, solutions } = await getContent();
  return (
    <>
      <JsonLd data={faqLd(process.faq.items)} />
      <SitePage id="process" content={{ process, global, solutions }} />
    </>
  );
}
