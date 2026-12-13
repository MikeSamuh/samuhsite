import { generateKeyPairSync } from "node:crypto";
import { importSPKI, jwtVerify } from "jose";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ga4Config, getAnalytics } from "@/lib/admin/ga4";
import { setEnv } from "../../app/api/_admin";

vi.mock("next/cache", async () => (await import("../../app/api/_admin")).cacheModule());

/** A throwaway key pair, made for this run: the module signs with the
 *  private half and the test checks the signature with the public half. */
const pair = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  publicKeyEncoding: { type: "spki", format: "pem" },
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
});

const ACCOUNT = { client_email: "reader@example.iam.gserviceaccount.com", private_key: pair.privateKey };
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const REPORT_URL = "https://analyticsdata.googleapis.com/v1beta/properties/123456:runReport";

interface ReportBody {
  dateRanges: { startDate: string; endDate: string }[];
  dimensions?: { name: string }[];
  metrics: { name: string }[];
  limit?: number;
  dimensionFilter?: { filter: { fieldName: string; inListFilter: { values: string[] } } };
}

const row = (dimension: string, ...metrics: (string | number)[]) => ({ dimensionValues: [{ value: dimension }], metricValues: metrics.map((m) => ({ value: String(m) })) });

function reportFor(body: ReportBody): unknown {
  const dimension = body.dimensions?.[0]?.name;
  if (!dimension) {
    return body.dateRanges[0].endDate === "today"
      ? { rows: [{ dimensionValues: [], metricValues: [{ value: "120" }, { value: "150" }, { value: "400" }, { value: "0.61" }, { value: "75.5" }] }] }
      : { rows: [{ dimensionValues: [], metricValues: [{ value: "100" }, { value: "130" }, { value: "350" }, { value: "0.5" }, { value: "60" }] }] };
  }
  if (dimension === "date") return { rows: [row("20261208", 50, 180), row("20261209", 70, 220)] };
  if (dimension === "pagePath") return { rows: [row("/", 200, 90), row("/about", 80, 40)] };
  if (dimension === "sessionSource") return { rows: [row("google", 90)] };
  if (dimension === "eventName") return { rows: [row("booking_open", 3), row("lead_submit", 9)] };
  if (dimension === "deviceCategory") return { rows: [row("mobile", 70)] };
  if (dimension === "country") return {};
  return {};
}

function stubGoogle(opts: { tokenStatus?: number; reportStatus?: number } = {}) {
  const tokens: { url: string; init: RequestInit }[] = [];
  const reports: { url: string; init: RequestInit; body: ReportBody }[] = [];
  const fetchMock = vi.fn(async (input: string, init: RequestInit) => {
    if (init.body instanceof URLSearchParams) {
      tokens.push({ url: input, init });
      return opts.tokenStatus ? new Response("invalid_grant", { status: opts.tokenStatus }) : Response.json({ access_token: "ya29.test" });
    }
    const body = JSON.parse(String(init.body)) as ReportBody;
    reports.push({ url: input, init, body });
    return opts.reportStatus ? new Response("PERMISSION_DENIED", { status: opts.reportStatus }) : Response.json(reportFor(body));
  });
  vi.stubGlobal("fetch", fetchMock);
  return { tokens, reports, fetchMock };
}

function configure(account: object = ACCOUNT) {
  setEnv("GA4_PROPERTY_ID", " 123456 ");
  setEnv("GA4_SERVICE_ACCOUNT_KEY", JSON.stringify(account));
}

beforeEach(() => {
  setEnv("GA4_PROPERTY_ID", undefined);
  setEnv("GA4_SERVICE_ACCOUNT_KEY", undefined);
});

describe("ga4Config", () => {
  it("is null with neither, or only one, of the two variables", () => {
    expect(ga4Config()).toBeNull();
    setEnv("GA4_PROPERTY_ID", "123456");
    expect(ga4Config()).toBeNull();
    setEnv("GA4_PROPERTY_ID", undefined);
    setEnv("GA4_SERVICE_ACCOUNT_KEY", JSON.stringify(ACCOUNT));
    expect(ga4Config()).toBeNull();
  });

  it("reads the key as one line of JSON, and trims the property id", () => {
    configure();
    expect(ga4Config()).toEqual({ propertyId: "123456", account: ACCOUNT });
  });

  it("reads the key as base64", () => {
    setEnv("GA4_PROPERTY_ID", "123456");
    setEnv("GA4_SERVICE_ACCOUNT_KEY", Buffer.from(JSON.stringify(ACCOUNT)).toString("base64"));
    expect(ga4Config()?.account.client_email).toBe(ACCOUNT.client_email);
  });

  it("is null for a key that is not JSON, or has no email or no private key", () => {
    setEnv("GA4_PROPERTY_ID", "123456");
    setEnv("GA4_SERVICE_ACCOUNT_KEY", "{ not json");
    expect(ga4Config()).toBeNull();
    setEnv("GA4_SERVICE_ACCOUNT_KEY", "not base64 json either");
    expect(ga4Config()).toBeNull();
    setEnv("GA4_SERVICE_ACCOUNT_KEY", JSON.stringify({ client_email: ACCOUNT.client_email }));
    expect(ga4Config()).toBeNull();
    setEnv("GA4_SERVICE_ACCOUNT_KEY", JSON.stringify({ private_key: ACCOUNT.private_key }));
    expect(ga4Config()).toBeNull();
  });
});

describe("getAnalytics", () => {
  it("throws when GA4 is not configured and asks Google nothing", async () => {
    const { fetchMock } = stubGoogle();
    await expect(getAnalytics(28)).rejects.toThrow("GA4 is not configured");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("trades a JWT signed by the service account for an access token", async () => {
    configure();
    const { tokens } = stubGoogle();
    await getAnalytics(28);
    expect(tokens).toHaveLength(1);
    expect(tokens[0].url).toBe(TOKEN_URL);
    expect(tokens[0].init.method).toBe("POST");
    expect(tokens[0].init.headers).toEqual({ "Content-Type": "application/x-www-form-urlencoded" });
    const form = tokens[0].init.body as URLSearchParams;
    expect(form.get("grant_type")).toBe("urn:ietf:params:oauth:grant-type:jwt-bearer");
    const { payload, protectedHeader } = await jwtVerify(form.get("assertion") ?? "", await importSPKI(pair.publicKey, "RS256"), {
      issuer: ACCOUNT.client_email,
      subject: ACCOUNT.client_email,
      audience: TOKEN_URL,
    });
    expect(protectedHeader).toEqual({ alg: "RS256", typ: "JWT" });
    expect(payload.scope).toBe("https://www.googleapis.com/auth/analytics.readonly");
    expect(payload.exp! - payload.iat!).toBe(3600);
  });

  it("reads a private key whose line breaks arrived as a backslash and an n", async () => {
    configure({ ...ACCOUNT, private_key: pair.privateKey.replace(/\n/g, "\\n") });
    const { reports } = stubGoogle();
    await getAnalytics(28);
    expect(reports).toHaveLength(8);
  });

  it("uses the account's own token_uri, as the endpoint and as the audience", async () => {
    configure({ ...ACCOUNT, token_uri: "https://tokens.example.test/token" });
    const { tokens } = stubGoogle();
    await getAnalytics(28);
    expect(tokens[0].url).toBe("https://tokens.example.test/token");
    const form = tokens[0].init.body as URLSearchParams;
    await expect(jwtVerify(form.get("assertion") ?? "", await importSPKI(pair.publicKey, "RS256"), { audience: "https://tokens.example.test/token" })).resolves.toBeDefined();
  });

  it("runs eight reports on the property with the access token", async () => {
    configure();
    const { reports, fetchMock } = stubGoogle();
    await getAnalytics(28);
    expect(fetchMock).toHaveBeenCalledTimes(9);
    expect(reports).toHaveLength(8);
    for (const r of reports) {
      expect(r.url).toBe(REPORT_URL);
      expect(r.init.method).toBe("POST");
      expect(r.init.headers).toEqual({ Authorization: "Bearer ya29.test", "Content-Type": "application/json" });
    }
  });

  it("asks for the last `days` days and the same span before them", async () => {
    configure();
    const { reports } = stubGoogle();
    await getAnalytics(28);
    const totals = reports.filter((r) => !r.body.dimensions);
    expect(totals.map((r) => r.body.dateRanges)).toEqual([[{ startDate: "28daysAgo", endDate: "today" }], [{ startDate: "56daysAgo", endDate: "29daysAgo" }]]);
    for (const r of totals) expect(r.body.metrics.map((m) => m.name)).toEqual(["activeUsers", "sessions", "screenPageViews", "engagementRate", "averageSessionDuration"]);
    for (const r of reports.filter((x) => x.body.dimensions)) expect(r.body.dateRanges).toEqual([{ startDate: "28daysAgo", endDate: "today" }]);
  });

  it("asks for each breakdown with its limit, and only the site's six events", async () => {
    configure();
    const { reports } = stubGoogle();
    await getAnalytics(28);
    const limits = Object.fromEntries(reports.filter((r) => r.body.dimensions).map((r) => [r.body.dimensions![0].name, r.body.limit]));
    expect(limits).toEqual({ date: 400, pagePath: 12, sessionSource: 10, eventName: 20, deviceCategory: 5, country: 8 });
    const events = reports.find((r) => r.body.dimensions?.[0].name === "eventName");
    expect(events?.body.dimensionFilter?.filter).toEqual({
      fieldName: "eventName",
      inListFilter: { values: ["lead_submit", "teaser_interact", "booking_open", "form_submit", "file_download", "video_start"] },
    });
  });

  it("shapes the answer as numbers, events by count, and empty for a report with no rows", async () => {
    configure();
    stubGoogle();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-10T00:00:00.000Z"));
    const a = await getAnalytics(28);
    expect(a.days).toBe(28);
    expect(a.totals).toEqual({ users: 120, sessions: 150, views: 400, engagementRate: 0.61, avgEngagement: 75.5 });
    expect(a.previous).toEqual({ users: 100, sessions: 130, views: 350, engagementRate: 0.5, avgEngagement: 60 });
    expect(a.series).toEqual([
      { date: "20261208", users: 50, views: 180 },
      { date: "20261209", users: 70, views: 220 },
    ]);
    expect(a.pages).toEqual([
      { path: "/", views: 200, users: 90 },
      { path: "/about", views: 80, users: 40 },
    ]);
    expect(a.sources).toEqual([{ source: "google", sessions: 90 }]);
    expect(a.events).toEqual([
      { name: "lead_submit", count: 9 },
      { name: "booking_open", count: 3 },
    ]);
    expect(a.devices).toEqual([{ device: "mobile", users: 70 }]);
    expect(a.countries).toEqual([]);
    expect(a.fetchedAt).toBe("2026-12-10T00:00:00.000Z");
  });

  it("reads zero for totals Google sent no row for, or sent as something not a number", async () => {
    configure();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_input: string, init: RequestInit) => {
        if (init.body instanceof URLSearchParams) return Response.json({ access_token: "ya29.test" });
        const body = JSON.parse(String(init.body)) as ReportBody;
        if (!body.dimensions && body.dateRanges[0].endDate === "today") return Response.json({ rows: [{ dimensionValues: [], metricValues: [{ value: "n/a" }, { value: "4" }] }] });
        return Response.json({});
      }),
    );
    const a = await getAnalytics(7);
    expect(a.totals).toEqual({ users: 0, sessions: 4, views: 0, engagementRate: 0, avgEngagement: 0 });
    expect(a.previous).toEqual({ users: 0, sessions: 0, views: 0, engagementRate: 0, avgEngagement: 0 });
    expect(a.series).toEqual([]);
  });

  it("throws with Google's answer when the token is refused, and runs no report", async () => {
    configure();
    const { reports } = stubGoogle({ tokenStatus: 400 });
    await expect(getAnalytics(28)).rejects.toThrow("token: 400 invalid_grant");
    expect(reports).toEqual([]);
  });

  it("throws with Google's answer when a report is refused", async () => {
    configure();
    stubGoogle({ reportStatus: 403 });
    await expect(getAnalytics(28)).rejects.toThrow("runReport: 403 PERMISSION_DENIED");
  });

  it("throws on a private key it cannot read, before asking Google anything", async () => {
    configure({ ...ACCOUNT, private_key: "not a key" });
    const { fetchMock } = stubGoogle();
    await expect(getAnalytics(28)).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
