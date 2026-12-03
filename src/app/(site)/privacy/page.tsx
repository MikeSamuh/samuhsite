import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";
import { getPageContent } from "@/lib/content/content";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const { privacy } = await getPageContent("legal");
  return pageMeta({ title: privacy.title, description: privacy.description, path: "/privacy" });
}

export default async function Page() {
  const legal = await getPageContent("legal");
  return <LegalPage policy={legal.privacy} labels={legal.labels} />;
}
