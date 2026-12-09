// Vercel Web Analytics for the admin's Analytics tab, read through
// Vercel's REST API (/v1/query/web-analytics, 3 Dec 2026). It counts every
// visitor, since it sets no cookie; GA4 counts the ones who accepted
// cookies. Server only. Needs VERCEL_ACCESS_TOKEN, a token that can read
// the project; without it the tab shows how to add one. Cached ten
// minutes, as GA4 is.

import { unstable_cache } from "next/cache";
import { ADMIN_BASE } from "./paths";

// the project on Vercel. Not secrets: an ID and a name
const TEAM = process.env.VERCEL_TEAM_ID || "team_mB1OsxVf3DAmOsWkSCK6ELgy";
const PROJECT = process.env.VERCEL_PROJECT_ID || "samuhsite";
const API = "https://api.vercel.com/v1/query/web-analytics";

export interface VercelRow { label: string; visitors: number; views: number }
export interface VercelAnalytics {
  days: number;
  visitors: number;
  views: number;
  /** the same span just before, to compare against */
  previous: { visitors: number; views: number };
  /** a point a day, the date as YYYYMMDD as GA4's */
  series: { date: string; visitors: number; views: number }[];
  pages: VercelRow[];
  referrers: VercelRow[];
  countries: VercelRow[];
  devices: VercelRow[];
  browsers: VercelRow[];
  os: VercelRow[];
  /** the site's own events (case_study_download and the like): visitors, and count as views */
  events: VercelRow[];
  fetchedAt: string;
}

export const vercelToken = (): string | null => process.env.VERCEL_ACCESS_TOKEN?.trim() || null;

async function ask<T>(path: string, params: Record<string, string>): Promise<T> {
  const token = vercelToken();
  if (!token) throw new Error("VERCEL_ACCESS_TOKEN is not set");
  const qs = new URLSearchParams({ projectId: PROJECT, teamId: TEAM, ...params });
  const res = await fetch(`${API}/${path}?${qs}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
  if (!res.ok) throw new Error(`Vercel Analytics answered ${res.status}`);
  return ((await res.json()) as { data: T }).data;
}

type Raw = Record<string, string | number | null> & { visitors: number; pageviews?: number; count?: number };

// the breakdowns this plan answers (9 Dec 2026): requestPath, route,
// referrerHostname, country, deviceType, osName, browserName, and by day.
// UTM ones need Web Analytics Plus; there is no city, entry or exit page
async function by(field: string, range: Record<string, string>, limit = 12, path = "visits/aggregate"): Promise<VercelRow[]> {
  const rows = await ask<Raw[]>(path, { ...range, by: field, limit: String(limit) });
  return rows
    .map((r) => ({ label: String(r[field] ?? "").trim(), visitors: r.visitors, views: r.pageviews ?? r.count ?? 0 }))
    // "Others" is Vercel's rest past the limit, not a page or a place
    .filter((r) => r.label && r.label !== "Others")
    .sort((a, b) => b.views - a.views);
}

async function fetchVercelAnalytics(days: number): Promise<VercelAnalytics> {
  const until = new Date();
  const span = days * 24 * 60 * 60 * 1000;
  const since = new Date(until.getTime() - span);
  const range = { since: since.toISOString(), until: until.toISOString() };
  const before = { since: new Date(since.getTime() - span).toISOString(), until: since.toISOString() };
  const soft = <T,>(p: Promise<T>, empty: T) => p.catch(() => empty);
  const [totals, prev, daily, pages, referrers, countries, devices, browsers, os, events] = await Promise.all([
    ask<{ visitors: number; pageviews: number }>("visits/count", range),
    soft(ask<{ visitors: number; pageviews: number }>("visits/count", before), { visitors: 0, pageviews: 0 }),
    soft(ask<{ timestamp: string; visitors: number; pageviews: number }[]>("visits/aggregate", { ...range, by: "day", limit: String(days + 2) }), []),
    by("requestPath", range, 40),
    by("referrerHostname", range, 15),
    by("country", range, 15),
    by("deviceType", range),
    soft(by("browserName", range, 10), []),
    soft(by("osName", range, 10), []),
    soft(by("eventName", range, 15, "events/aggregate"), []),
  ]);
  return {
    days,
    visitors: totals.visitors,
    views: totals.pageviews,
    previous: { visitors: prev.visitors, views: prev.pageviews },
    series: daily.map((d) => ({ date: d.timestamp.slice(0, 10).replaceAll("-", ""), visitors: d.visitors, views: d.pageviews })),
    // the team's own visits to the admin are not the site's pages
    pages: pages.filter((p) => !p.label.startsWith(ADMIN_BASE)).slice(0, 15),
    referrers: referrers.slice(0, 10),
    countries: countries.slice(0, 10),
    devices,
    browsers,
    os,
    events,
    fetchedAt: until.toISOString(),
  };
}

export const getVercelAnalytics = unstable_cache(fetchVercelAnalytics, ["vercel-analytics"], { revalidate: 600, tags: ["analytics"] });
