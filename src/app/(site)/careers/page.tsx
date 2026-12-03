import type { Metadata } from "next";
import Link from "next/link";
import { CareersNote } from "@/components/careers/CareersNote";
import { openJobs } from "@/lib/admin/jobs";
import { formatDate } from "@/lib/insights";
import { getPageContent } from "@/lib/content/content";
import { pageMeta } from "@/lib/seo";
import { CAREERS_PATH } from "@/lib/site";
import "@/components/contact/contact.css";

export async function generateMetadata(): Promise<Metadata> {
  // the title and description are the admin's (careers, Search and sharing)
  const { meta } = await getPageContent("careers");
  return pageMeta({ title: meta.title, description: meta.description, path: CAREERS_PATH });
}

/** /careers (call of 6 Nov 2026): the open roles, newest first, posted from
 *  the admin's Careers tab. With none open the page says so and invites a
 *  note. Draft copy, Wilfred's to confirm with Jake. */
export default async function CareersPage() {
  const [jobs, c] = await Promise.all([openJobs(), getPageContent("careers")]);
  return (
    <>
      <section className="L-sec L-page-head" data-n="01">
        <div className="L-wrap">
          <div className="L-head">
            <span className="L-n">01</span>
            <div>
              <p className="eyebrow L-eyebrow">{c.head.kicker}</p>
              <h1 className="display L-page-title">{c.head.title}</h1>
              <p className="lede">{jobs.length ? c.head.ledeOpen : c.head.ledeNone}</p>
            </div>
          </div>
        </div>
      </section>
      {jobs.length ? (
        <section className="L-sec L-sec-h" data-n="02" id="roles">
          <div className="L-wrap">
            <div className="L-head">
              <span className="L-n">02</span>
              <div>
                <p className="eyebrow L-eyebrow">{c.roles.kicker}</p>
                <h2 className="sec">{jobs.length === 1 ? c.roles.one : c.roles.many.replace("{n}", String(jobs.length))}</h2>
              </div>
            </div>
            <ul className="L-offer">
              {jobs.map((j) => (
                <li key={j.slug}>
                  <Link className="L-offer-line" href={`${CAREERS_PATH}/${j.slug}`}>
                    <span className="L-offer-name">{j.title}</span>
                    <span className="L-mid">
                      {j.summary}
                      <span className="L-cap careers-meta">{[j.remote ? c.roles.remote : "", j.location, j.type, j.posted ? `${c.roles.posted} ${formatDate(j.posted)}` : ""].filter(Boolean).join(" · ")}</span>
                    </span>
                    <span className="arrow" aria-hidden>&rarr;</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : (
        <section className="L-sec L-sec-h" data-n="02" id="note">
          <div className="L-wrap">
            <div className="L-head">
              <span className="L-n">02</span>
              <div>
                <p className="eyebrow L-eyebrow">{c.note.kicker}</p>
                <h2 className="sec">{c.note.title}</h2>
              </div>
            </div>
            <p className="L-mid">{c.note.text}</p>
            <CareersNote words={c.note} />
          </div>
        </section>
      )}
    </>
  );
}
