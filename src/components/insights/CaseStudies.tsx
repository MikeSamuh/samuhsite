"use client";

import Image from "next/image";
import { track as trackGa } from "@/lib/analytics";
import { track as trackVercel } from "@vercel/analytics";
import type { InsightsContent } from "@/lib/content/defaults";

/** The case studies on Insights (the client, 7 Dec 2026): a card each, the
 *  cover, the tag, the title and a line, the whole card the download. Each
 *  goes through /download/<slug>, which counts it for the admin, and sends
 *  case_study_download to GA4 (with consent) and Vercel. */
export function CaseStudies({ c }: { c: InsightsContent["cases"] }) {
  return (
    <div className="ins-cases">
      {c.items.filter((it) => it.url).map((it) => (
        <a
          key={it.slug}
          className="card ins-case"
          href={`/download/${it.slug}`}
          target="_blank"
          rel="noopener"
          onClick={() => { trackGa("case_study_download"); trackVercel("case_study_download", { file: it.slug }); }}
        >
          {it.cover ? (
            <span className="ins-case-art"><Image src={it.cover} alt="" width={1280} height={720} sizes="(max-width: 900px) 100vw, 50vw" /></span>
          ) : null}
          <span className="card-tag">{it.tag}</span>
          <span className="ins-case-title">{it.title}</span>
          {it.line ? <span className="ins-case-line">{it.line}</span> : null}
          <span className="inline-link ins-case-cta">{c.cta} <span className="arrow">&rarr;</span></span>
        </a>
      ))}
    </div>
  );
}
