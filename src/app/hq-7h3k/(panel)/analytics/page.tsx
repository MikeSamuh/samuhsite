import Link from "next/link";
import { TrendChart } from "@/components/admin/TrendChart";
import { ga4Config, getAnalytics, type Analytics, type Totals } from "@/lib/admin/ga4";
import { ADMIN_BASE } from "@/lib/admin/paths";
import { downloadStat } from "@/lib/admin/downloads";
import { getContent } from "@/lib/content/content";
import { gaId as gaIdOf } from "@/lib/tags";
import { getVercelAnalytics, vercelToken, type VercelAnalytics } from "@/lib/admin/vercel-analytics";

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

/** Vercel Web Analytics: everyone who came, cookies or not */
function VercelPanel({ v }: { v: VercelAnalytics }) {
  const rows = (list: VercelAnalytics["pages"]) => list.map((r) => ({ label: r.label, n: r.views }));
  return (
    <>
      <div className="adm-tiles">
        <Tile k="Visitors" v={v.visitors.toLocaleString()} />
        <Tile k="Page views" v={v.views.toLocaleString()} />
      </div>
      <div className="adm-grid adm-grid-2" style={{ marginTop: 16 }}>
        <div className="adm-card">
          <div className="adm-card-title">Top pages</div>
          <div className="adm-card-note">Views. The admin&rsquo;s own pages are left out</div>
          <Bars rows={rows(v.pages)} max={v.pages[0]?.views ?? 0} />
        </div>
        <div className="adm-card">
          <div className="adm-card-title">Where visitors came from</div>
          <div className="adm-card-note">Views, by the site that sent them</div>
          <Bars rows={rows(v.referrers)} max={v.referrers[0]?.views ?? 0} />
        </div>
        <div className="adm-card">
          <div className="adm-card-title">Campaigns</div>
          <div className="adm-card-note">Views, by utm_source</div>
          {v.campaigns.length ? <Bars rows={rows(v.campaigns)} max={v.campaigns[0]?.views ?? 0} /> : <p className="adm-note">Not on this plan: Vercel shows campaigns with its Web Analytics Plus add-on. GA4 has them under Traffic acquisition.</p>}
        </div>
        <div className="adm-card">
          <div className="adm-card-title">Devices and countries</div>
          <div className="adm-card-note">Views</div>
          <Bars rows={[...rows(v.devices), ...rows(v.countries)]} max={Math.max(v.devices[0]?.views ?? 0, v.countries[0]?.views ?? 0)} />
        </div>
      </div>
      <p className="adm-note" style={{ marginTop: 12 }}>Last {v.days} days, everyone who visited: Vercel Analytics sets no cookie. Fetched {new Date(v.fetchedAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}, cached ten minutes.</p>
    </>
  );
}

function Setup({ gaId }: { gaId?: string }) {
  return (
    <div className="adm-grid adm-grid-2">
      <div className="adm-card">
        <div className="adm-card-title">1. Turn on the tag</div>
        <ol className="adm-steps">
          <li>The site loads Google Analytics 4, measurement ID <span className="adm-code">{gaId ?? "G-GTW2GRE9WY"}</span>, on the live site, once a visitor accepts cookies. Nothing to set up.</li>
          <li>Visitors who decline cookies are not counted in GA4. Vercel Analytics sets no cookie and counts everyone.</li>
          <li>Page views, plus the site&rsquo;s own events, start flowing: <span className="adm-code">lead_submit</span>, <span className="adm-code">teaser_interact</span>, <span className="adm-code">booking_open</span>. Mark <span className="adm-code">lead_submit</span> as a key event in GA4 so it counts as a conversion.</li>
        </ol>
        <p className="adm-note" style={{ marginTop: 12 }}>{gaId ? <><span className="adm-badge adm-badge-ok">Tag on</span> GA4 {gaId} loads on this deployment.</> : <><span className="adm-badge adm-badge-warn">Tag off</span> GA4 only loads on the production deployment.</>}</p>
      </div>
      <div className="adm-card">
        <div className="adm-card-title">2. Connect this tab</div>
        <ol className="adm-steps">
          <li>In Google Cloud, make a project (or reuse one), enable the <strong>Google Analytics Data API</strong>, and create a service account. Create a JSON key for it and download it.</li>
          <li>In GA4, Admin &rarr; Property access management, add the service account&rsquo;s email as a <strong>Viewer</strong>.</li>
          <li>In Vercel, add <span className="adm-code">GA4_PROPERTY_ID</span> (the numeric id under Admin &rarr; Property details) and <span className="adm-code">GA4_SERVICE_ACCOUNT_KEY</span>, the JSON key file pasted as one line, or base64 of it. Redeploy.</li>
        </ol>
      </div>
    </div>
  );
}

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const { days: d } = await searchParams;
  const days = RANGES.includes(Number(d)) ? Number(d) : 28;
  const cfg = ga4Config();
  const gaId = gaIdOf() ?? undefined;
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
          <p className="adm-lede">{cfg ? `Google Analytics 4, last ${days} days` : vdata ? `Vercel Analytics, last ${days} days. GA4 is collecting; its numbers are not connected to this tab yet` : "GA4 and Vercel Analytics are collecting. Neither is connected to this tab yet"}</p>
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
      {data ? <Dashboard a={data} /> : <Setup gaId={gaId} />}
      <div className="adm-section">
        <h2 className="adm-section-title">Vercel Analytics</h2>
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
