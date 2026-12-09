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
const API = "https://api.vercel.com/v1/query/web-analytics/visits";

export interface VercelRow { label: string; visitors: number; views: number }
export interface VercelAnalytics {
  days: number;
  visitors: number;
  views: number;
  pages: VercelRow[];
  referrers: VercelRow[];
  countries: VercelRow[];
  devices: VercelRow[];
  campaigns: VercelRow[];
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

type Raw = Record<string, string | number | null> & { visitors: number; pageviews: number };

async function by(field: string, range: Record<string, string>, limit = 12): Promise<VercelRow[]> {
  const rows = await ask<Raw[]>("aggregate", { ...range, by: field, limit: String(limit) });
  return rows
    .map((r) => ({ label: String(r[field] ?? "").trim(), visitors: r.visitors, views: r.pageviews }))
    .filter((r) => r.label)
    .sort((a, b) => b.views - a.views);
}

async function fetchVercelAnalytics(days: number): Promise<VercelAnalytics> {
  const until = new Date();
  const since = new Date(until.getTime() - days * 24 * 60 * 60 * 1000);
  const range = { since: since.toISOString(), until: until.toISOString() };
  const [totals, pages, referrers, countries, devices, campaigns] = await Promise.all([
    ask<{ visitors: number; pageviews: number }>("count", range),
    by("requestPath", range, 30),
    by("referrerHostname", range),
    by("country", range),
    by("deviceType", range),
    // UTM breakdowns need Web Analytics Plus or Enterprise; without it Vercel
    // answers 402, so the campaigns are left empty rather than failing the tab (9 Dec 2026)
    by("utmSource", range).catch(() => [] as VercelRow[]),
  ]);
  return {
    days,
    visitors: totals.visitors,
    views: totals.pageviews,
    // the team's own visits to the admin are not the site's pages
    pages: pages.filter((p) => !p.label.startsWith(ADMIN_BASE)).slice(0, 10),
    referrers: referrers.slice(0, 8),
    countries: countries.slice(0, 6),
    devices,
    campaigns: campaigns.slice(0, 8),
    fetchedAt: until.toISOString(),
  };
}

export const getVercelAnalytics = unstable_cache(fetchVercelAnalytics, ["vercel-analytics"], { revalidate: 600, tags: ["analytics"] });
