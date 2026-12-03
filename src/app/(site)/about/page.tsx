import type { Metadata } from "next";
import { getContent, getPageContent } from "@/lib/content/content";
import { SitePage } from "@/components/site/Site";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  // the title and description are the admin's (about, Search and sharing)
  const { meta } = await getPageContent("about");
  return pageMeta({ title: meta.title, description: meta.description, path: "/about" });
}

export default async function AboutPage() {
  const { about, global } = await getContent();
  return <SitePage id="about" content={{ about, global }} />;
}
