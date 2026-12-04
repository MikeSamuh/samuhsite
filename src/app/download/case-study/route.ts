import { NextResponse } from "next/server";
import { countCaseStudyDownload } from "@/lib/admin/downloads";
import { getPageContent } from "@/lib/content/content";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The case study's download (3 Dec 2026): every click on "Download the
 *  case study" comes through here, is counted, and is sent on to the file
 *  set in the admin (Content, Home, Case study). The count needs no cookie
 *  consent, so it counts every download where GA4 only counts the visitors
 *  who said yes. The admin's Analytics tab shows it. */
export async function GET(req: Request) {
  const { case: c } = await getPageContent("home");
  try {
    await countCaseStudyDownload();
  } catch (e) {
    // a failed count never blocks the download
    console.error("[download] case study count failed", e);
  }
  return NextResponse.redirect(new URL(c.url || "/", req.url), 302);
}

/** a link check or preview (HEAD) is not a download: sent on, not counted */
export async function HEAD(req: Request) {
  const { case: c } = await getPageContent("home");
  return NextResponse.redirect(new URL(c.url || "/", req.url), 302);
}
