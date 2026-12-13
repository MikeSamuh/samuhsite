import { beforeEach, describe, expect, it, vi } from "vitest";
import { ADMIN_BASE } from "@/lib/admin/paths";
import { setEnv } from "../../app/api/_admin";

vi.mock("next/cache", async () => (await import("../../app/api/_admin")).cacheModule());

type Module = typeof import("@/lib/admin/vercel-analytics");

/** The module reads the team and the project when it loads. */
async function load(): Promise<Module> {
  vi.resetModules();
  return import("@/lib/admin/vercel-analytics");
}

const API = "https://api.vercel.com/v1/query/web-analytics";
const NOW = new Date("2026-12-10T00:00:00.000Z");
const DAY = 24 * 60 * 60 * 1000;

type Reply = (path: string, query: URLSearchParams) => unknown;

/** Answers Vercel's API from `reply`; a thrown error is a failed request. */
function stubVercel(reply: Reply) {
  const calls: { path: string; query: URLSearchParams; init: RequestInit }[] = [];
  const fetchMock = vi.fn(async (input: string, init: RequestInit) => {
    const url = new URL(input);
    const path = url.pathname.replace("/v1/query/web-analytics/", "");
    calls.push({ path, query: url.searchParams, init });
    try {
      return Response.json({ data: reply(path, url.searchParams) });
    } catch {
      return new Response("no", { status: 402 });
    }
  });
  vi.stubGlobal("fetch", fetchMock);
  return { calls, fetchMock };
}

const happy: Reply = (path, q) => {
  const by = q.get("by");
  if (path === "visits/count") return q.get("until") === NOW.toISOString() ? { visitors: 40, pageviews: 100 } : { visitors: 30, pageviews: 80 };
  if (path === "events/aggregate") return [{ eventName: "case_study_download", visitors: 4, count: 6 }];
  if (by === "day") return [{ timestamp: "2026-12-08T00:00:00.000Z", visitors: 10, pageviews: 20 }, { timestamp: "2026-12-09T00:00:00.000Z", visitors: 30, pageviews: 80 }];
  if (by === "requestPath") {
    return [
      { requestPath: "/about", visitors: 5, pageviews: 9 },
      { requestPath: "/", visitors: 20, pageviews: 50 },
      { requestPath: `${ADMIN_BASE}/posts`, visitors: 1, pageviews: 70 },
      { requestPath: "Others", visitors: 2, pageviews: 3 },
      { requestPath: null, visitors: 1, pageviews: 1 },
      { requestPath: "  ", visitors: 1, pageviews: 1 },
    ];
  }
  if (by === "referrerHostname") return [{ referrerHostname: "example.com", visitors: 3, pageviews: 4 }];
  if (by === "country") return [{ country: "US", visitors: 3, pageviews: 4 }];
  if (by === "deviceType") return [{ deviceType: "mobile", visitors: 3, pageviews: 4 }, { deviceType: "desktop", visitors: 9, pageviews: 30 }];
  if (by === "browserName") return [{ browserName: "Safari", visitors: 3, pageviews: 4 }];
  if (by === "osName") return [{ osName: "iOS", visitors: 3, pageviews: 4 }];
  return [];
};

beforeEach(() => {
  setEnv("VERCEL_TEAM_ID", undefined);
  setEnv("VERCEL_PROJECT_ID", undefined);
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
});

describe("vercelToken", () => {
  it("is the trimmed token, or null when unset or blank", async () => {
    const { vercelToken } = await load();
    setEnv("VERCEL_ACCESS_TOKEN", undefined);
    expect(vercelToken()).toBeNull();
    setEnv("VERCEL_ACCESS_TOKEN", "   ");
    expect(vercelToken()).toBeNull();
    setEnv("VERCEL_ACCESS_TOKEN", "  token-x \n");
    expect(vercelToken()).toBe("token-x");
  });
});

describe("getVercelAnalytics", () => {
  it("throws without a token and asks Vercel nothing", async () => {
    setEnv("VERCEL_ACCESS_TOKEN", undefined);
    const { fetchMock } = stubVercel(happy);
    const { getVercelAnalytics } = await load();
    await expect(getVercelAnalytics(7)).rejects.toThrow("VERCEL_ACCESS_TOKEN is not set");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("asks only Vercel's API, with the token as a bearer, for the default team and project, uncached", async () => {
    setEnv("VERCEL_ACCESS_TOKEN", "token-x");
    const { calls, fetchMock } = stubVercel(happy);
    const { getVercelAnalytics } = await load();
    await getVercelAnalytics(7);
    expect(calls).toHaveLength(10);
    for (const [input] of fetchMock.mock.calls) expect(input.startsWith(`${API}/`)).toBe(true);
    for (const call of calls) {
      expect(call.init.headers).toEqual({ Authorization: "Bearer token-x" });
      expect(call.init.cache).toBe("no-store");
      expect(call.init.method).toBeUndefined();
      expect(call.query.get("projectId")).toBe("samuhsite");
      expect(call.query.get("teamId")).toBe("team_mB1OsxVf3DAmOsWkSCK6ELgy");
    }
  });

  it("reads the team and the project from the environment when they are set", async () => {
    setEnv("VERCEL_ACCESS_TOKEN", "token-x");
    setEnv("VERCEL_TEAM_ID", "team_other");
    setEnv("VERCEL_PROJECT_ID", "other-project");
    const { calls } = stubVercel(happy);
    const { getVercelAnalytics } = await load();
    await getVercelAnalytics(7);
    expect(calls[0].query.get("teamId")).toBe("team_other");
    expect(calls[0].query.get("projectId")).toBe("other-project");
  });

  it("asks for the span up to now, the same span just before, and each breakdown with its limit", async () => {
    setEnv("VERCEL_ACCESS_TOKEN", "token-x");
    const { calls } = stubVercel(happy);
    const { getVercelAnalytics } = await load();
    await getVercelAnalytics(7);
    const since = new Date(NOW.getTime() - 7 * DAY).toISOString();
    const counts = calls.filter((c) => c.path === "visits/count");
    expect(counts.map((c) => [c.query.get("since"), c.query.get("until")])).toEqual([
      [since, NOW.toISOString()],
      [new Date(NOW.getTime() - 14 * DAY).toISOString(), since],
    ]);
    const limits = Object.fromEntries(calls.filter((c) => c.query.get("by")).map((c) => [`${c.path} ${c.query.get("by")}`, c.query.get("limit")]));
    expect(limits).toEqual({
      "visits/aggregate day": "9",
      "visits/aggregate requestPath": "40",
      "visits/aggregate referrerHostname": "15",
      "visits/aggregate country": "15",
      "visits/aggregate deviceType": "12",
      "visits/aggregate browserName": "10",
      "visits/aggregate osName": "10",
      "events/aggregate eventName": "15",
    });
  });

  it("shapes the answer: totals, the span before, a point a day, and rows by views", async () => {
    setEnv("VERCEL_ACCESS_TOKEN", "token-x");
    stubVercel(happy);
    const { getVercelAnalytics } = await load();
    const a = await getVercelAnalytics(7);
    expect(a.days).toBe(7);
    expect(a.visitors).toBe(40);
    expect(a.views).toBe(100);
    expect(a.previous).toEqual({ visitors: 30, views: 80 });
    expect(a.series).toEqual([
      { date: "20261208", visitors: 10, views: 20 },
      { date: "20261209", visitors: 30, views: 80 },
    ]);
    expect(a.devices).toEqual([
      { label: "desktop", visitors: 9, views: 30 },
      { label: "mobile", visitors: 3, views: 4 },
    ]);
    expect(a.referrers).toEqual([{ label: "example.com", visitors: 3, views: 4 }]);
    expect(a.countries).toEqual([{ label: "US", visitors: 3, views: 4 }]);
    expect(a.browsers).toEqual([{ label: "Safari", visitors: 3, views: 4 }]);
    expect(a.os).toEqual([{ label: "iOS", visitors: 3, views: 4 }]);
    expect(a.fetchedAt).toBe(NOW.toISOString());
  });

  it("leaves the admin's own pages, Vercel's Others row and unnamed rows out of the pages", async () => {
    setEnv("VERCEL_ACCESS_TOKEN", "token-x");
    stubVercel(happy);
    const { getVercelAnalytics } = await load();
    expect((await getVercelAnalytics(7)).pages).toEqual([
      { label: "/", visitors: 20, views: 50 },
      { label: "/about", visitors: 5, views: 9 },
    ]);
  });

  it("counts an event's count as its views", async () => {
    setEnv("VERCEL_ACCESS_TOKEN", "token-x");
    stubVercel(happy);
    const { getVercelAnalytics } = await load();
    expect((await getVercelAnalytics(7)).events).toEqual([{ label: "case_study_download", visitors: 4, views: 6 }]);
  });

  it("keeps at most 15 pages, 10 referrers and 10 countries", async () => {
    setEnv("VERCEL_ACCESS_TOKEN", "token-x");
    const many = (field: string) => Array.from({ length: 30 }, (_, i) => ({ [field]: `row-${i}`, visitors: 1, pageviews: 100 - i }));
    stubVercel((path, q) => {
      const by = q.get("by") ?? "";
      return ["requestPath", "referrerHostname", "country"].includes(by) ? many(by) : happy(path, q);
    });
    const { getVercelAnalytics } = await load();
    const a = await getVercelAnalytics(7);
    expect(a.pages).toHaveLength(15);
    expect(a.referrers).toHaveLength(10);
    expect(a.countries).toHaveLength(10);
    expect(a.pages[0].label).toBe("row-0");
  });

  it("shows empty for the parts that may fail: the span before, the days, browsers, systems and events", async () => {
    setEnv("VERCEL_ACCESS_TOKEN", "token-x");
    stubVercel((path, q) => {
      const by = q.get("by") ?? "";
      if (path === "visits/count" && q.get("until") !== NOW.toISOString()) throw new Error("fail");
      if (["day", "browserName", "osName", "eventName"].includes(by)) throw new Error("fail");
      return happy(path, q);
    });
    const { getVercelAnalytics } = await load();
    const a = await getVercelAnalytics(7);
    expect(a.visitors).toBe(40);
    expect(a.previous).toEqual({ visitors: 0, views: 0 });
    expect(a.series).toEqual([]);
    expect(a.browsers).toEqual([]);
    expect(a.os).toEqual([]);
    expect(a.events).toEqual([]);
    expect(a.pages).toHaveLength(2);
  });

  it.each([["visits/count", null], ["visits/aggregate", "requestPath"], ["visits/aggregate", "referrerHostname"], ["visits/aggregate", "country"], ["visits/aggregate", "deviceType"]])(
    "throws with Vercel's status when %s (by %s) fails",
    async (failingPath, failingBy) => {
      setEnv("VERCEL_ACCESS_TOKEN", "token-x");
      stubVercel((path, q) => {
        if (path === failingPath && q.get("by") === failingBy && (failingBy || q.get("until") === NOW.toISOString())) throw new Error("fail");
        return happy(path, q);
      });
      const { getVercelAnalytics } = await load();
      await expect(getVercelAnalytics(7)).rejects.toThrow("Vercel Analytics answered 402");
    },
  );
});
