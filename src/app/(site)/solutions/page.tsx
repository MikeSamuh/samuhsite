import type { Metadata } from "next";
import { getContent, getPageContent } from "@/lib/content/content";
import { SitePage } from "@/components/site/Site";
import { JsonLd } from "@/components/site/JsonLd";
import { faqLd, pageMeta } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  // the title and description are the admin's (solutions, Search and sharing)
  const { meta } = await getPageContent("solutions");
  return pageMeta({ title: meta.title, description: meta.description, path: "/solutions" });
}

export default async function SolutionsPage() {
  const { solutions, global, start } = await getContent();
  return (
    <>
      <JsonLd data={faqLd(solutions.faq.items)} />
      <SitePage id="solutions" content={{ solutions, global, start }} />
    </>
  );
}
