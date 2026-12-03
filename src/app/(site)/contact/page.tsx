import type { Metadata } from "next";
import { getContent, getPageContent } from "@/lib/content/content";
import { SitePage } from "@/components/site/Site";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  // the title and description are the admin's (contact, Search and sharing)
  const { meta } = await getPageContent("contact");
  return pageMeta({ title: meta.title, description: meta.description, path: "/contact" });
}

export default async function ContactPage() {
  const { contact, global, start } = await getContent();
  return <SitePage id="contact" content={{ contact, global, start }} />;
}
