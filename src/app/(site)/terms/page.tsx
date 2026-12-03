import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";
import { getPageContent } from "@/lib/content/content";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const { terms } = await getPageContent("legal");
  return pageMeta({ title: terms.title, description: terms.description, path: "/terms" });
}

export default async function Page() {
  const legal = await getPageContent("legal");
  return <LegalPage policy={legal.terms} labels={legal.labels} />;
}
