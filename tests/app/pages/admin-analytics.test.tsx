import "./_mocks";
import { generateKeyPairSync } from "node:crypto";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import AnalyticsPage from "@/app/hq-7h3k/(panel)/analytics/page";
import { countDownload } from "@/lib/admin/downloads";
import { ADMIN_BASE } from "@/lib/admin/paths";
import { DEFAULTS } from "@/lib/content/defaults";
import { hrefsIn, props, textOf } from "./_kit";

/** The admin's Analytics tab. It reads GA4 and Vercel over the network, so
 *  each test that wants numbers stubs fetch with its own. The numbers
 *  asserted are the ones the stub hands over, or arithmetic on them. */

const page = (days?: string) => AnalyticsPage(props({}, days === undefined ? {} : { days }) as Parameters<typeof AnalyticsPage>[0]);
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const tile = (name: string) => [...document.querySelectorAll(".adm-tile")].find((t) => textOf(t.querySelector(".adm-tile-k")) === name);
const card = (title: string) => [...document.querySelectorAll<HTMLElement>(".adm-card")].find((c) => textOf(c.querySelector(".adm-card-title")) === title);

/** What Vercel's Web Analytics API answers, by path and breakdown. */
const VERCEL = {
  now: { visitors: 120, pageviews: 300 },
  before: { visitors: 100, pageviews: 200 },
  // three days: the chart's axis labels share a key when there are only two
  // (src/components/admin/TrendChart.tsx, labelsAt), which React warns about
  days: [
    { timestamp: "2026-12-10T00:00:00.000Z", visitors: 40, pageviews: 100 },
    { timestamp: "2026-12-11T00:00:00.000Z", visitors: 50, pageviews: 140 },
    { timestamp: "2026-12-12T00:00:00.000Z", visitors: 70, pageviews: 160 },
  ],
  paths: [
    { requestPath: "/", visitors: 80, pageviews: 150 },
    { requestPath: `${ADMIN_BASE}/blog`, visitors: 2, pageviews: 90 },
    { requestPath: "/solutions", visitors: 30, pageviews: 60 },
    { requestPath: "Others", visitors: 1, pageviews: 1 },
  ],
  events: [{ eventName: "case_study_download", visitors: 4, count: 6 }],
};

function stubVercel() {
  let counts = 0;
  const calls: URL[] = [];
  vi.stubGlobal("fetch", vi.fn(async (input: string | URL | Request) => {
    const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url);
    calls.push(url);
    if (url.hostname !== "api.vercel.com") throw new Error(`unexpected request: ${url.href}`);
    const by = url.searchParams.get("by");
    if (url.pathname.endsWith("/visits/count")) {
      // the page asks for this span first, then the one before it; tell them apart by their dates
      counts++;
      const until = new Date(url.searchParams.get("until") ?? "").getTime();
      return json({ data: Date.now() - until < 60_000 ? VERCEL.now : VERCEL.before });
    }
    if (url.pathname.endsWith("/events/aggregate")) return json({ data: VERCEL.events });
    if (by === "day") return json({ data: VERCEL.days });
    if (by === "requestPath") return json({ data: VERCEL.paths });
    return json({ data: [] });
  }));
  return { calls, counts: () => counts };
}

describe("the Analytics tab, with nothing connected", () => {
  it("renders with one h1, asks nothing of the network, and says how to connect Vercel", async () => {
    const { container } = render(await page());
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    expect(container.querySelector(".adm-lede")).toHaveTextContent("Vercel Analytics, last 28 days");
    expect(container).toHaveTextContent("VERCEL_ACCESS_TOKEN");
    expect(fetch).not.toHaveBeenCalled();
    // no range to pick while there are no numbers to show
    expect(container.querySelector(".adm-range")).toBeNull();
  });

  it.each([["7", 7], ["90", 90], ["5", 28], ["abc", 28]])("reads ?days=%s as %i days", async (asked, days) => {
    const { container } = render(await page(asked));
    expect(container.querySelector(".adm-lede")).toHaveTextContent(`last ${days} days`);
  });

  it("lists every case study's downloads, counted on the site itself", async () => {
    const slugs = ["case-study", ...DEFAULTS.insights.cases.items.map((it) => it.slug).filter((s) => s !== "case-study")];
    await countDownload(slugs[0]);
    await countDownload(slugs[0]);
    render(await page());
    const rows = [...card("Case study downloads")!.querySelectorAll("p.adm-note")];
    expect(rows).toHaveLength(slugs.length);
    expect(textOf(rows[0].querySelector("strong"))).toBe("2");
    expect(rows[0]).toHaveTextContent(/last .+\(New York time\)/);
    for (const row of rows.slice(1)) expect(textOf(row.querySelector("strong"))).toBe("0");
    for (const it of DEFAULTS.insights.cases.items.filter((x) => x.slug !== "case-study")) expect(card("Case study downloads")).toHaveTextContent(it.tag);
  });

  it("links out to GA4 and to Vercel in new tabs", async () => {
    render(await page());
    for (const name of [/GA4/, /Vercel Analytics/]) {
      const link = screen.getByRole("link", { name });
      expect(link.getAttribute("href")).toMatch(/^https:\/\//);
      expect(link).toHaveAttribute("target", "_blank");
      expect(link.getAttribute("rel")).toContain("noopener");
    }
  });

  it("builds the Vercel link from the team and project when they are set", async () => {
    process.env.VERCEL_TEAM_SLUG = "a-team";
    process.env.VERCEL_PROJECT_NAME = "a-project";
    render(await page());
    expect(screen.getByRole("link", { name: /Vercel Analytics/ })).toHaveAttribute("href", "https://vercel.com/a-team/a-project/analytics");
  });
});

describe("the Analytics tab, with Vercel connected", () => {
  it("shows visitors, views and pages per visitor against the span before", async () => {
    process.env.VERCEL_ACCESS_TOKEN = "a-test-token";
    const { calls, counts } = stubVercel();
    render(await page("7"));
    expect(counts()).toBe(2);
    expect(calls.every((u) => u.hostname === "api.vercel.com")).toBe(true);
    const { now, before } = VERCEL;
    const pct = (a: number, b: number) => `${a >= b ? "+" : ""}${(((a - b) / b) * 100).toFixed(0)}%`;
    expect(tile("Visitors")).toHaveTextContent(String(now.visitors));
    expect(tile("Visitors")).toHaveTextContent(pct(now.visitors, before.visitors));
    expect(tile("Page views")).toHaveTextContent(String(now.pageviews));
    expect(tile("Page views")).toHaveTextContent(pct(now.pageviews, before.pageviews));
    expect(textOf(tile("Pages per visitor")!.querySelector(".adm-tile-v"))).toBe((now.pageviews / now.visitors).toFixed(1));
    expect(textOf(tile("Downloads and events")!.querySelector(".adm-tile-v"))).toBe(String(VERCEL.events[0].count));
    expect(screen.getByRole("img", { name: "Visitors by day" })).toBeInTheDocument();
  });

  it("sends the token as a bearer, never in the URL", async () => {
    process.env.VERCEL_ACCESS_TOKEN = "a-test-token";
    const { calls } = stubVercel();
    render(await page());
    expect(calls.length).toBeGreaterThan(0);
    expect(calls.some((u) => u.href.includes("a-test-token"))).toBe(false);
    const init = vi.mocked(fetch).mock.calls[0][1];
    expect(init?.headers).toEqual({ Authorization: "Bearer a-test-token" });
  });

  it("leaves the admin's own pages, and Vercel's Others row, out of the top pages", async () => {
    process.env.VERCEL_ACCESS_TOKEN = "a-test-token";
    stubVercel();
    render(await page());
    const labels = [...card("Top pages")!.querySelectorAll(".adm-bar-label")].map(textOf);
    expect(labels).toEqual(["/", "/solutions"]);
  });

  it("offers the three ranges as links, the one in use marked", async () => {
    process.env.VERCEL_ACCESS_TOKEN = "a-test-token";
    stubVercel();
    const { container } = render(await page("90"));
    const range = container.querySelector<HTMLElement>(".adm-range")!;
    expect(hrefsIn(range)).toEqual([7, 28, 90].map((d) => `${ADMIN_BASE}/analytics?days=${d}`));
    expect([...range.querySelectorAll('[aria-current="true"]')].map(textOf)).toEqual(["90 days"]);
  });

  it("still renders, and says why, when Vercel does not answer", async () => {
    process.env.VERCEL_ACCESS_TOKEN = "a-test-token";
    vi.stubGlobal("fetch", vi.fn(async () => json({ error: "forbidden" }, 403)));
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const { container } = render(await page());
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    expect(container.querySelector(".adm-note-error")).toHaveTextContent("Vercel Analytics answered 403");
    expect(card("Case study downloads")).toBeTruthy();
    expect(logged).toHaveBeenCalled();
  });
});

describe("the Analytics tab, with GA4 connected", () => {
  /** a service account whose key signs for real; Google's two endpoints are stubbed */
  function connectGa4() {
    const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
    process.env.GA4_PROPERTY_ID = "123456";
    process.env.GA4_SERVICE_ACCOUNT_KEY = JSON.stringify({ client_email: "reader@a-project.iam.gserviceaccount.com", private_key: privateKey });
  }
  const TOTALS = { now: ["200", "260", "500", "0.5", "95"], before: ["100", "130", "400", "0.4", "60"] };
  const row = (dims: string[], metrics: string[]) => ({ dimensionValues: dims.map((value) => ({ value })), metricValues: metrics.map((value) => ({ value })) });

  function stubGoogle() {
    const reports: { dimensions?: { name: string }[]; dateRanges: { startDate: string }[] }[] = [];
    vi.stubGlobal("fetch", vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input instanceof Request ? input.url : input);
      if (url === "https://oauth2.googleapis.com/token") return json({ access_token: "an-access-token" });
      if (url !== `https://analyticsdata.googleapis.com/v1beta/properties/${process.env.GA4_PROPERTY_ID}:runReport`) throw new Error(`unexpected request: ${url}`);
      const body = JSON.parse(String(init?.body)) as (typeof reports)[number];
      reports.push(body);
      const dim = body.dimensions?.[0]?.name;
      if (!dim) return json({ rows: [row([], body.dateRanges[0].startDate === "28daysAgo" ? TOTALS.now : TOTALS.before)] });
      if (dim === "date") return json({ rows: [row(["20261210"], ["80", "200"]), row(["20261211"], ["90", "240"]), row(["20261212"], ["110", "260"])] });
      if (dim === "pagePath") return json({ rows: [row(["/"], ["300", "150"]), row(["/teamq"], ["120", "70"])] });
      return json({});
    }));
    return reports;
  }

  it("shows GA4's totals against the span before, and the top pages", async () => {
    connectGa4();
    const reports = stubGoogle();
    const { container } = render(await page());
    expect(container.querySelector(".adm-note-error")).toBeNull();
    expect(container.querySelector(".adm-lede")).toHaveTextContent("Google Analytics 4, last 28 days");
    expect(reports).toHaveLength(8);
    const [users, , , rate, seconds] = TOTALS.now.map(Number);
    const usersBefore = Number(TOTALS.before[0]);
    expect(textOf(tile("Users")!.querySelector(".adm-tile-v"))).toBe(String(users));
    expect(tile("Users")).toHaveTextContent(`+${(((users - usersBefore) / usersBefore) * 100).toFixed(0)}%`);
    expect(textOf(tile("Engagement rate")!.querySelector(".adm-tile-v"))).toBe(`${(rate * 100).toFixed(0)}%`);
    expect(textOf(tile("Avg. session")!.querySelector(".adm-tile-v"))).toBe(`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`);
    expect([...card("Top pages")!.querySelectorAll(".adm-bar-label")].map(textOf)).toEqual(["/", "/teamq"]);
    expect(screen.getByRole("link", { name: /GA4/ }).getAttribute("href")).toContain(`/p${process.env.GA4_PROPERTY_ID}/`);
  });

  it("says GA4 did not answer, and keeps the rest of the page, when Google refuses", async () => {
    connectGa4();
    vi.stubGlobal("fetch", vi.fn(async () => json({ error: "denied" }, 403)));
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const { container } = render(await page());
    expect(card("GA4 did not answer")).toBeTruthy();
    expect(container.querySelector(".adm-note-error")).toHaveTextContent(/403/);
    expect(card("Case study downloads")).toBeTruthy();
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    expect(logged).toHaveBeenCalled();
  });

  it("ignores a key that is not a service account, and falls back to Vercel's line", async () => {
    process.env.GA4_PROPERTY_ID = "123456";
    process.env.GA4_SERVICE_ACCOUNT_KEY = "not-json";
    const { container } = render(await page());
    expect(container.querySelector(".adm-lede")).toHaveTextContent("Vercel Analytics, last 28 days");
    expect(fetch).not.toHaveBeenCalled();
  });
});
