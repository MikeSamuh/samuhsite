import type { Metadata } from "next";
import { BASELINE, OPTIMIZER_MOVES } from "@/components/teamq-teaser/model";
import { bestForProductiveDays, score } from "@/lib/teaser/score";
import { getContent, getPageContent } from "@/lib/content/content";
import { SiteHome } from "@/components/site/Site";
import { JsonLd } from "@/components/site/JsonLd";
import { faqLd, pageMeta } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  // the title and description are the admin's (home, Search and sharing)
  const { meta } = await getPageContent("home");
  return pageMeta({ title: meta.title, absolute: true, description: meta.description, path: "/" });
}

export default async function Home() {
  // the TeamQ section is the whole /teamq experience, the tool live on the
  // page (2 Nov 2026). Scored here, on the server, the same way /teamq does
  // it, so the home page carries no typed-in numbers
  const baseline = score(BASELINE);
  const { values, levers, score: best } = bestForProductiveDays(OPTIMIZER_MOVES);
  const answer = { values, levers, days: best.days, mhq: best.mhq };
  const { home, global, start } = await getContent();
  return (
    <>
      <JsonLd data={faqLd(home.faq.items)} />
      <SiteHome teamq={{ baseline, answer, tool: home.tool, box: start.form }} content={{ home, global, start }} />
    </>
  );
}
