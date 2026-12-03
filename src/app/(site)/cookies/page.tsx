import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";
import { getPageContent } from "@/lib/content/content";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const { cookies } = await getPageContent("legal");
  return pageMeta({ title: cookies.title, description: cookies.description, path: "/cookies" });
}

export default async function Page() {
  const legal = await getPageContent("legal");
  return <LegalPage policy={legal.cookies} labels={legal.labels} />;
}
