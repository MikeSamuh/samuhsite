import { NextResponse } from "next/server";
import { countDownload } from "@/lib/admin/downloads";
import { getContent } from "@/lib/content/content";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Where a download slug sends the reader: the home's case study (its file
 *  is set on Content, Home, Case study) or one of the case studies on
 *  Insights (Content, Insights, Case studies). Unknown slugs go home. */
async function fileFor(slug: string): Promise<string | null> {
  const { home, insights } = await getContent();
  if (slug === "case-study") return home.case.url || null;
  return insights.cases.items.find((it) => it.slug === slug)?.url || null;
}

/** A case study's download (3 Dec 2026): every click comes through here,
 *  is counted, and is sent on to the file. The count needs no cookie
 *  consent, so it counts every download where GA4 only counts the visitors
 *  who said yes. The admin's Analytics tab shows it. */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const to = await fileFor(slug);
  if (!to) return NextResponse.redirect(new URL("/", req.url), 302);
  try {
    await countDownload(slug);
  } catch (e) {
    // a failed count never blocks the download
    console.error("[download] count failed", slug, e);
  }
  return NextResponse.redirect(new URL(to, req.url), 302);
}

/** a link check or preview (HEAD) is not a download: sent on, not counted */
export async function HEAD(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return NextResponse.redirect(new URL((await fileFor(slug)) || "/", req.url), 302);
}
