import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET, HEAD } from "@/app/download/[slug]/route";
import { downloadStat } from "@/lib/admin/downloads";
import { DEFAULTS } from "@/lib/content/defaults";
import { memoryStore, storeKeys } from "../../../helpers/store";
import { ORIGIN, params, resetAdmin } from "../../api/_admin";

vi.mock("next/cache", async () => (await import("../../api/_admin")).cacheModule());

const get = (slug: string) => GET(new Request(`${ORIGIN}/download/${slug}`), params({ slug }));
const head = (slug: string) => HEAD(new Request(`${ORIGIN}/download/${slug}`, { method: "HEAD" }), params({ slug }));

const HOME_FILE = DEFAULTS.home.case.url;
const SECOND = DEFAULTS.insights.cases.items[1];

beforeEach(() => resetAdmin());

describe("GET /download/[slug]", () => {
  it("sends the home's case study on to its file with a 302, and counts it", async () => {
    const res = await get("case-study");
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe(`${ORIGIN}${HOME_FILE}`);
    expect(storeKeys()).toEqual(["stats:case-study-downloads"]);
    expect((await downloadStat("case-study"))?.count).toBe(1);
  });

  it("counts every download", async () => {
    await get("case-study");
    await get("case-study");
    await get("case-study");
    expect((await downloadStat("case-study"))?.count).toBe(3);
  });

  it("sends an Insights case study on to its own file, counted under its own slug", async () => {
    const res = await get(SECOND.slug);
    expect(res.headers.get("location")).toBe(`${ORIGIN}${SECOND.url}`);
    expect(storeKeys()).toEqual([`stats:downloads:${SECOND.slug}`]);
  });

  it("follows the file the team set in the admin, a full URL included", async () => {
    await memoryStore.set("content:home", { data: { case: { url: "https://files.example.test/new.pdf" } }, updatedAt: "", updatedBy: "staff@example.com" });
    const res = await get("case-study");
    expect(res.headers.get("location")).toBe("https://files.example.test/new.pdf");
  });

  it("sends an unknown slug home, and counts nothing", async () => {
    const res = await get("no-such-file");
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe(`${ORIGIN}/`);
    expect(storeKeys()).toEqual([]);
  });

  it("sends a case study whose file was emptied home, and counts nothing", async () => {
    await memoryStore.set("content:home", { data: { case: { url: "" } }, updatedAt: "", updatedBy: "staff@example.com" });
    const res = await get("case-study");
    expect(res.headers.get("location")).toBe(`${ORIGIN}/`);
    expect(storeKeys()).toEqual(["content:home"]);
  });

  it("still sends the reader to the file when the count fails", async () => {
    vi.spyOn(memoryStore, "set").mockRejectedValue(new Error("store down"));
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await get("case-study");
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe(`${ORIGIN}${HOME_FILE}`);
    expect(error).toHaveBeenCalledOnce();
  });

  it("stores nothing about the reader", async () => {
    await GET(new Request(`${ORIGIN}/download/case-study`, { headers: { "x-forwarded-for": "203.0.113.9", "user-agent": "a browser", referer: "https://example.com/" } }), params({ slug: "case-study" }));
    const rec = await memoryStore.get<Record<string, unknown>>("stats:case-study-downloads");
    expect(Object.keys(rec ?? {}).sort()).toEqual(["count", "last"]);
  });
});

describe("HEAD /download/[slug]", () => {
  it("sends a link check on to the file without counting it", async () => {
    const res = await head("case-study");
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe(`${ORIGIN}${HOME_FILE}`);
    expect(storeKeys()).toEqual([]);
  });

  it("sends an unknown slug home", async () => {
    const res = await head("no-such-file");
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe(`${ORIGIN}/`);
  });
});
