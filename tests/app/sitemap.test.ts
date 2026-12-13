import { beforeEach, describe, expect, it, vi } from "vitest";
import sitemap from "@/app/sitemap";
import { saveJob } from "@/lib/admin/jobs";
import { ADMIN_BASE } from "@/lib/admin/paths";
import type { Post } from "@/lib/insights-shared";
import { SITE_URL } from "@/lib/seo";
import { resetAdmin } from "./api/_admin";

const insights = vi.hoisted(() => ({ publishedPosts: vi.fn<() => Promise<unknown[]>>() }));

vi.mock("next/cache", async () => (await import("./api/_admin")).cacheModule());
vi.mock("@/lib/insights", () => ({ publishedPosts: insights.publishedPosts }));

const post = (over: Partial<Post>): Post => ({ slug: "a-post", title: "A post", type: "article", status: "published", date: "2026-10-21", author: "", summary: "", tags: [], body: "", ...over });

const PAGES = ["/", "/about", "/science", "/solutions", "/teamq", "/insights", "/contact", "/careers", "/privacy", "/terms", "/cookies"];

beforeEach(() => {
  resetAdmin();
  insights.publishedPosts.mockReset();
  insights.publishedPosts.mockResolvedValue([]);
});

describe("sitemap.xml", () => {
  it("lists the eleven pages, in order, with nothing else when there are no posts or roles", async () => {
    const map = await sitemap();
    expect(map.map((e) => e.url)).toEqual(PAGES.map((p) => `${SITE_URL}${p}`));
  });

  it("gives the home the top priority and every entry a priority and a change frequency", async () => {
    const map = await sitemap();
    expect(map[0]).toEqual({ url: `${SITE_URL}/`, changeFrequency: "monthly", priority: 1 });
    for (const entry of map.slice(1)) {
      expect(entry.priority).toBeLessThan(1);
      expect(entry.changeFrequency).toBeDefined();
    }
  });

  it("adds each published post under /insights, dated by its own date", async () => {
    insights.publishedPosts.mockResolvedValue([post({ slug: "newer", date: "2026-11-30" }), post({ slug: "older", date: "2026-10-21", type: "video" })]);
    const map = await sitemap();
    expect(map.slice(PAGES.length)).toEqual([
      { url: `${SITE_URL}/insights/newer`, lastModified: "2026-11-30", changeFrequency: "yearly", priority: 0.6 },
      { url: `${SITE_URL}/insights/older`, lastModified: "2026-10-21", changeFrequency: "yearly", priority: 0.6 },
    ]);
  });

  it("dates the Insights index by the newest post, whatever order they come in", async () => {
    insights.publishedPosts.mockResolvedValue([post({ slug: "a", date: "2026-10-21" }), post({ slug: "b", date: "2026-11-30" }), post({ slug: "c", date: "2026-09-01" })]);
    const index = (await sitemap()).find((e) => e.url === `${SITE_URL}/insights`);
    expect(index).toEqual({ url: `${SITE_URL}/insights`, changeFrequency: "weekly", priority: 0.8, lastModified: "2026-11-30" });
  });

  it("leaves the Insights index undated with no posts", async () => {
    const index = (await sitemap()).find((e) => e.url === `${SITE_URL}/insights`);
    expect(index?.lastModified).toBeUndefined();
  });

  it("leaves research entries out: they link to Sapien Labs, and do not date the index", async () => {
    insights.publishedPosts.mockResolvedValue([post({ slug: "research", type: "research", date: "2026-12-01" }), post({ slug: "article", date: "2026-10-21" })]);
    const map = await sitemap();
    expect(map.map((e) => e.url)).not.toContain(`${SITE_URL}/insights/research`);
    expect(map.find((e) => e.url === `${SITE_URL}/insights`)?.lastModified).toBe("2026-10-21");
  });

  it("adds open roles only, each dated by its last save, before the posts", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-06T10:00:00.000Z"));
    await saveJob({ title: "Team Coach", status: "open", apply: "jobs@example.com" }, "staff@example.com");
    await saveJob({ title: "A Draft" }, "staff@example.com");
    await saveJob({ title: "A Closed Role", status: "closed" }, "staff@example.com");
    insights.publishedPosts.mockResolvedValue([post({ slug: "a-post" })]);
    const map = await sitemap();
    expect(map.slice(PAGES.length)).toEqual([
      { url: `${SITE_URL}/careers/team-coach`, lastModified: "2026-11-06T10:00:00.000Z", changeFrequency: "weekly", priority: 0.5 },
      { url: `${SITE_URL}/insights/a-post`, lastModified: "2026-10-21", changeFrequency: "yearly", priority: 0.6 },
    ]);
  });

  it("never lists the admin, the API or a download link", async () => {
    await saveJob({ title: "Team Coach", status: "open", apply: "jobs@example.com" }, "staff@example.com");
    insights.publishedPosts.mockResolvedValue([post({})]);
    for (const { url } of await sitemap()) {
      expect(url.startsWith(`${SITE_URL}/`)).toBe(true);
      expect(url).not.toContain(ADMIN_BASE);
      expect(url).not.toContain("/api/");
      expect(url).not.toContain("/download/");
    }
  });
});
