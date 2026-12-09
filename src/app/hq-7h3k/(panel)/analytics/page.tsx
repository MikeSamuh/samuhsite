import Link from "next/link";
import { TrendChart } from "@/components/admin/TrendChart";
import { ga4Config, getAnalytics, type Analytics, type Totals } from "@/lib/admin/ga4";
import { ADMIN_BASE } from "@/lib/admin/paths";
import { downloadStat } from "@/lib/admin/downloads";
import { getContent } from "@/lib/content/content";
import { getVercelAnalytics, vercelToken, type VercelAnalytics, type VercelRow } from "@/lib/admin/vercel-analytics";

const RANGES = [7, 28, 90];

function pct(now: number, before: number): string | null {
  if (!before) return null;
  const d = ((now - before) / before) * 100;
  return `${d >= 0 ? "+" : ""}${d.toFixed(0)}% vs the ${"previous period"}`;
}

function Tile({ k, v, d, up }: { k: string; v: string; d?: string | null; up?: boolean | null }) {
  return (
    <div className="adm-tile">
      <span className="adm-tile-k">{k}</span>
      <span className="adm-tile-v">{v}</span>
      {d ? <span className="adm-tile-d" data-up={up === null || up === undefined ? undefined : String(up)}>{d}</span> : null}
    </div>
  );
}

function Bars({ rows, max }: { rows: { label: string; n: number }[]; max: number }) {
  if (!rows.length) return <p className="adm-note">Nothing yet.</p>;
  return (
    <div className="adm-bars">
      {rows.map((r) => (
        <div className="adm-bar" key={r.label}>
          <span className="adm-bar-label" title={r.label}>{r.label}</span>
          <span className="adm-bar-n">{r.n.toLocaleString()}</span>
          <span className="adm-bar-track"><span className="adm-bar-fill" style={{ width: `${Math.max(2, (r.n / Math.max(1, max)) * 100)}%` }} /></span>
        </div>
      ))}
    </div>
  );
}

function mmss(s: number): string {
  return `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
}

function Dashboard({ a }: { a: Analytics }) {
  const t: Totals = a.totals, p: Totals = a.previous;
  const up = (now: number, before: number) => (before ? now >= before : null);
  return (
    <>
      <div className="adm-tiles">
        <Tile k="Users" v={t.users.toLocaleString()} d={pct(t.users, p.users)} up={up(t.users, p.users)} />
        <Tile k="Sessions" v={t.sessions.toLocaleString()} d={pct(t.sessions, p.sessions)} up={up(t.sessions, p.sessions)} />
        <Tile k="Page views" v={t.views.toLocaleString()} d={pct(t.views, p.views)} up={up(t.views, p.views)} />
        <Tile k="Engagement rate" v={`${(t.engagementRate * 100).toFixed(0)}%`} d={pct(t.engagementRate, p.engagementRate)} up={up(t.engagementRate, p.engagementRate)} />
        <Tile k="Avg. session" v={mmss(t.avgEngagement)} d={pct(t.avgEngagement, p.avgEngagement)} up={up(t.avgEngagement, p.avgEngagement)} />
      </div>
      <div className="adm-card" style={{ marginTop: 16 }}>
        <div className="adm-card-title">Users by day</div>
        <TrendChart points={a.series.map((s) => ({ date: s.date, value: s.users }))} label="Users" />
      </div>
      <div className="adm-grid adm-grid-2" style={{ marginTop: 16 }}>
        <div className="adm-card">
          <div className="adm-card-title">Top pages</div>
          <div className="adm-card-note">Views</div>
          <Bars rows={a.pages.map((r) => ({ label: r.path, n: r.views }))} max={a.pages[0]?.views ?? 0} />
        </div>
        <div className="adm-card">
          <div className="adm-card-title">Sources</div>
          <div className="adm-card-note">Sessions</div>
          <Bars rows={a.sources.map((r) => ({ label: r.source, n: r.sessions }))} max={a.sources[0]?.sessions ?? 0} />
        </div>
        <div className="adm-card">
          <div className="adm-card-title">Events</div>
          <div className="adm-card-note">lead_submit: form sent · teaser_interact: TeamQ slider moved · booking_open: calendar shown · case_study_download: case study downloaded</div>
          <Bars rows={a.events.map((r) => ({ label: r.name, n: r.count }))} max={a.events[0]?.count ?? 0} />
        </div>
        <div className="adm-card">
          <div className="adm-card-title">Devices and countries</div>
          <div className="adm-card-note">Users</div>
          <Bars rows={[...a.devices.map((r) => ({ label: r.device, n: r.users })), ...a.countries.slice(0, 5).map((r) => ({ label: r.country, n: r.users }))]} max={Math.max(a.devices[0]?.users ?? 0, a.countries[0]?.users ?? 0)} />
        </div>
      </div>
      <p className="adm-note" style={{ marginTop: 12 }}>Fetched {new Date(a.fetchedAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}, cached ten minutes.</p>
    </>
  );
}

/** Vercel Web Analytics: everyone who came, cookies or not. Every
 *  breakdown the plan answers (9 Dec 2026) */
function VercelPanel({ v }: { v: VercelAnalytics }) {
  const rows = (list: VercelRow[]) => list.map((r) => ({ label: r.label, n: r.views }));
  const visitorsOf = (list: VercelRow[]) => list.map((r) => ({ label: r.label, n: r.visitors }));
  const up = (now: number, before: number) => (before ? now >= before : null);
  const ppv = (views: number, visitors: number) => (visitors ? views / visitors : 0);
  const card = (title: string, note: string, list: { label: string; n: number }[]) => (
    <div className="adm-card">
      <div className="adm-card-title">{title}</div>
      <div className="adm-card-note">{note}</div>
      <Bars rows={list} max={Math.max(0, ...list.map((r) => r.n))} />
    </div>
  );
  return (
    <>
      <div className="adm-tiles">
        <Tile k="Visitors" v={v.visitors.toLocaleString()} d={pct(v.visitors, v.previous.visitors)} up={up(v.visitors, v.previous.visitors)} />
        <Tile k="Page views" v={v.views.toLocaleString()} d={pct(v.views, v.previous.views)} up={up(v.views, v.previous.views)} />
        <Tile k="Pages per visitor" v={ppv(v.views, v.visitors).toFixed(1)} d={pct(ppv(v.views, v.visitors), ppv(v.previous.views, v.previous.visitors))} up={up(ppv(v.views, v.visitors), ppv(v.previous.views, v.previous.visitors))} />
        <Tile k="Downloads and events" v={v.events.reduce((n, e) => n + e.views, 0).toLocaleString()} />
      </div>
      <div className="adm-card" style={{ marginTop: 16 }}>
        <div className="adm-card-title">Visitors by day</div>
        <TrendChart points={v.series.map((s) => ({ date: s.date, value: s.visitors }))} label="Visitors" />
      </div>
      <div className="adm-grid adm-grid-2" style={{ marginTop: 16 }}>
        {card("Top pages", "Views. The admin\u2019s own pages are left out", rows(v.pages))}
        {card("Where visitors came from", "Views, by the site that sent them. Google and Bing show here as google.com and bing.com", rows(v.referrers))}
        {card("Countries", "Visitors", visitorsOf(v.countries))}
        {card("Events", "Times each happened. case_study_download: a case study downloaded", rows(v.events))}
        {card("Devices", "Visitors", visitorsOf(v.devices))}
        {card("Browsers", "Visitors", visitorsOf(v.browsers))}
        {card("Operating systems", "Visitors", visitorsOf(v.os))}
      </div>
      <p className="adm-note" style={{ marginTop: 12 }}>Last {v.days} days against the {v.days} before, everyone who visited: Vercel Analytics sets no cookie. Search words are not here: Google keeps them in Search Console. Fetched {new Date(v.fetchedAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}, cached ten minutes.</p>
    </>
  );
}

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const { days: d } = await searchParams;
  const days = RANGES.includes(Number(d)) ? Number(d) : 28;
  const cfg = ga4Config();
  let data: Analytics | null = null;
  let error: string | null = null;
  if (cfg) {
    try {
      data = await getAnalytics(days);
    } catch (e) {
      error = e instanceof Error ? e.message : "Could not read GA4";
      console.error("[admin] GA4", e);
    }
  }
  // Vercel's own numbers, when a token is set; a failure there never takes GA4's down with it
  let vdata: VercelAnalytics | null = null;
  let verror: string | null = null;
  if (vercelToken()) {
    try {
      vdata = await getVercelAnalytics(days);
    } catch (e) {
      verror = e instanceof Error ? e.message : "Could not read Vercel Analytics";
      console.error("[admin] Vercel Analytics", e);
    }
  }
  // every case study's count: the home's, then the ones on Insights
  const { insights } = await getContent();
  const files = [{ slug: "case-study", name: "Fortune 10 healthcare (home and Insights)" }, ...insights.cases.items.filter((it) => it.slug !== "case-study").map((it) => ({ slug: it.slug, name: it.tag }))];
  const downloads = await Promise.all(files.map(async (f) => ({ ...f, stat: await downloadStat(f.slug) })));
  const vercel = process.env.VERCEL_ANALYTICS_URL || (process.env.VERCEL_TEAM_SLUG && process.env.VERCEL_PROJECT_NAME ? `https://vercel.com/${process.env.VERCEL_TEAM_SLUG}/${process.env.VERCEL_PROJECT_NAME}/analytics` : "https://vercel.com/dashboard");
  return (
    <>
      <div className="adm-head">
        <div>
          <h1 className="adm-title">Analytics</h1>
          <p className="adm-lede">{cfg ? `Google Analytics 4, last ${days} days` : `Vercel Analytics, last ${days} days`}</p>
        </div>
        <div className="adm-actions">
          {cfg || vdata ? (
            <span className="adm-range" role="group" aria-label="Range">
              {RANGES.map((r) => <Link key={r} href={`${ADMIN_BASE}/analytics?days=${r}`} aria-current={r === days ? "true" : undefined}>{r} days</Link>)}
            </span>
          ) : null}
          <a className="adm-btn" href={cfg ? `https://analytics.google.com/analytics/web/#/p${cfg.propertyId}/reports/intelligenthome` : "https://analytics.google.com/"} target="_blank" rel="noopener noreferrer">GA4 ↗</a>
          <a className="adm-btn" href={vercel} target="_blank" rel="noopener noreferrer">Vercel Analytics ↗</a>
        </div>
      </div>
      {error ? (
        <div className="adm-card" style={{ marginBottom: 16 }}>
          <div className="adm-card-title">GA4 did not answer</div>
          <p className="adm-note adm-note-error">{error}</p>
          <p className="adm-note" style={{ marginTop: 8 }}>Usually the service account is not a Viewer on the property, the Data API is not enabled on the Cloud project, or the key was pasted with line breaks.</p>
        </div>
      ) : null}
      {/* counted on the site itself, so every download is here whatever the
          visitor chose about cookies (src/app/download/case-study) */}
      <div className="adm-card" style={{ marginBottom: 16 }}>
        <div className="adm-card-title">Case study downloads</div>
        <div className="adm-card-note">All time, every click on a case study&rsquo;s download link. GA4 and Vercel also get each one as the event case_study_download</div>
        {downloads.map((d) => (
          <p className="adm-note" key={d.slug} style={{ marginTop: 8 }}>
            <strong>{d.stat ? d.stat.count.toLocaleString() : "Not available"}</strong> &middot; {d.name}
            {d.stat?.last ? <> &middot; last {new Date(d.stat.last).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "America/New_York" })} (New York time)</> : null}
          </p>
        ))}
      </div>
      {/* GA4's own panel only once it is connected; no set-up steps here (Wilfred, 9 Dec 2026) */}
      {data ? <Dashboard a={data} /> : null}
      <div className="adm-section">
        {cfg ? <h2 className="adm-section-title">Vercel Analytics</h2> : null}
        {vdata ? <VercelPanel v={vdata} /> : (
          <div className="adm-card">
            {verror ? <p className="adm-note adm-note-error">{verror}. The token may have expired or lost access to the project.</p> : null}
            <p className="adm-note">Vercel Analytics is counting every visit already. To show its numbers here, create a token at vercel.com/account/tokens that can read the samuhsite project, add it in Vercel as <span className="adm-code">VERCEL_ACCESS_TOKEN</span> for Production, and redeploy. Until then the button above opens them in Vercel.</p>
          </div>
        )}
      </div>
    </>
  );
}
