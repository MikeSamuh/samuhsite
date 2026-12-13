import { beforeEach, describe, expect, it, vi } from "vitest";
import { JOBS_TAG, JOB_STATUSES, JOB_TYPES, applyHref, deleteJob, getJob, getOpenJob, listJobs, openJobs, saveJob } from "@/lib/admin/jobs";
import { memoryStore, storeKeys } from "../../helpers/store";
import { STAFF, cache, resetAdmin } from "../../app/api/_admin";

vi.mock("next/cache", async () => (await import("../../app/api/_admin")).cacheModule());

beforeEach(() => resetAdmin());

describe("the constants", () => {
  it("are the three statuses and the four types", () => {
    expect(JOB_STATUSES).toEqual(["draft", "open", "closed"]);
    expect(JOB_TYPES).toEqual(["Full-time", "Part-time", "Contract", "Internship"]);
  });
});

describe("saveJob", () => {
  it("fills a title-only posting with the defaults: a draft, full-time, not remote, no dates", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-06T10:00:00.000Z"));
    const job = await saveJob({ title: "  Team Coach " }, STAFF);
    expect(job).toEqual({
      slug: "team-coach",
      title: "Team Coach",
      location: "",
      remote: false,
      type: "Full-time",
      summary: "",
      html: "",
      apply: "",
      status: "draft",
      posted: "",
      closes: "",
      createdAt: "2026-11-06T10:00:00.000Z",
      updatedAt: "2026-11-06T10:00:00.000Z",
      updatedBy: STAFF,
    });
    expect(storeKeys()).toEqual(["job:team-coach"]);
    expect(await getJob("team-coach")).toEqual(job);
  });

  it("revalidates the careers pages and the sitemap", async () => {
    await saveJob({ title: "Team Coach" }, STAFF);
    expect(cache.revalidateTag).toHaveBeenCalledWith(JOBS_TAG);
    expect(cache.revalidatePath.mock.calls).toEqual([["/careers"], ["/careers/[slug]", "page"], ["/careers/team-coach"], ["/sitemap.xml"]]);
  });

  it("posts an open role today when no day is given, and keeps a given day", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-06T10:00:00.000Z"));
    expect((await saveJob({ title: "A", status: "open", apply: "jobs@example.com" }, STAFF)).posted).toBe("2026-11-06");
    expect((await saveJob({ title: "B", status: "open", apply: "jobs@example.com", posted: "2026-11-01", closes: "2026-12-01" }, STAFF))).toMatchObject({ posted: "2026-11-01", closes: "2026-12-01" });
    expect((await saveJob({ title: "C", status: "closed" }, STAFF)).posted).toBe("");
  });

  it("cleans the body as a post's is cleaned", async () => {
    const job = await saveJob({ title: "A", html: '<p onclick="x()">Body</p><script>bad()</script>' }, STAFF);
    expect(job.html).toBe("<p>Body</p>");
  });

  it("uses a given slug over the title, slugified", async () => {
    expect((await saveJob({ slug: "My Role", title: "Other" }, STAFF)).slug).toBe("my-role");
  });

  it("accepts an email address or an https link as the way to apply", async () => {
    expect((await saveJob({ title: "A", apply: "jobs@example.com" }, STAFF)).apply).toBe("jobs@example.com");
    expect((await saveJob({ title: "B", apply: "https://example.com/apply" }, STAFF)).apply).toBe("https://example.com/apply");
  });

  it.each([["http://example.com/apply"], ["javascript:alert(1)"], ["call us"], ["https://example.com/a b"]])("refuses %j as the way to apply", async (apply) => {
    await expect(saveJob({ title: "A", apply }, STAFF)).rejects.toThrow("How to apply is an email address or an https link.");
    expect(storeKeys()).toEqual([]);
  });

  it("refuses an open posting with no way to apply", async () => {
    await expect(saveJob({ title: "A", status: "open" }, STAFF)).rejects.toThrow("An open posting needs a way to apply: an email address or a link.");
    expect(storeKeys()).toEqual([]);
  });

  it("refuses a posting with no title, or a title with nothing to make an address from", async () => {
    await expect(saveJob({ title: "  " }, STAFF)).rejects.toThrow("A posting needs a title.");
    await expect(saveJob({ title: "!!!" }, STAFF)).rejects.toThrow("A posting needs a title.");
    await expect(saveJob({}, STAFF)).rejects.toThrow();
    await expect(saveJob(null, STAFF)).rejects.toThrow();
    expect(storeKeys()).toEqual([]);
    expect(cache.revalidateTag).not.toHaveBeenCalled();
  });

  it.each([
    [{ title: "A", type: "Volunteer" }],
    [{ title: "A", status: "live" }],
    [{ title: "A", posted: "6 Nov 2026" }],
    [{ title: "A", closes: "2026-11-6" }],
    [{ title: "A", remote: "yes" }],
    [{ title: "x".repeat(161) }],
    [{ title: "A", summary: "x".repeat(401) }],
    [{ title: "A", html: "x".repeat(100_001) }],
  ])("refuses %j", async (input) => {
    await expect(saveJob(input, STAFF)).rejects.toThrow();
    expect(storeKeys()).toEqual([]);
  });

  it("keeps createdAt across saves", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-06T10:00:00.000Z"));
    await saveJob({ title: "Role" }, STAFF);
    vi.setSystemTime(new Date("2026-11-07T10:00:00.000Z"));
    const again = await saveJob({ title: "Role", summary: "edited" }, "second@example.com", "role");
    expect(again).toMatchObject({ createdAt: "2026-11-06T10:00:00.000Z", updatedAt: "2026-11-07T10:00:00.000Z", updatedBy: "second@example.com" });
  });

  it("moves a posting when its slug changes: the old key goes and both addresses revalidate", async () => {
    await saveJob({ title: "Old Role" }, STAFF);
    resetAdmin();
    await saveJob({ slug: "new-role", title: "New Role" }, STAFF, "old-role");
    expect(storeKeys()).toEqual(["job:new-role"]);
    const paths = cache.revalidatePath.mock.calls.map((c) => c[0]);
    expect(paths).toContain("/careers/new-role");
    expect(paths).toContain("/careers/old-role");
  });
});

describe("reading", () => {
  async function seed() {
    await saveJob({ title: "Draft" }, STAFF);
    await saveJob({ title: "Older", status: "open", apply: "jobs@example.com", posted: "2026-11-01" }, STAFF);
    await saveJob({ title: "Newer", status: "open", apply: "https://example.com/apply", posted: "2026-11-20" }, STAFF);
    await saveJob({ title: "Closed", status: "closed", posted: "2026-11-25" }, STAFF);
    await memoryStore.set("post:not-a-job", { slug: "not-a-job" });
  }

  it("lists every posting newest first, by the day posted", async () => {
    await seed();
    const slugs = (await listJobs()).map((j) => j.slug);
    expect(slugs).toHaveLength(4);
    expect(slugs.indexOf("closed")).toBeLessThan(slugs.indexOf("newer"));
    expect(slugs.indexOf("newer")).toBeLessThan(slugs.indexOf("older"));
  });

  it("gives the site only the open ones", async () => {
    await seed();
    expect((await openJobs()).map((j) => j.slug)).toEqual(["newer", "older"]);
  });

  it("finds an open posting by slug, and not a draft, a closed or a missing one", async () => {
    await seed();
    expect((await getOpenJob("newer"))?.title).toBe("Newer");
    expect(await getOpenJob("draft")).toBeUndefined();
    expect(await getOpenJob("closed")).toBeUndefined();
    expect(await getOpenJob("missing")).toBeUndefined();
    expect(await getJob("missing")).toBeNull();
  });

  it("deletes a posting and revalidates", async () => {
    await seed();
    resetAdmin();
    await deleteJob("newer");
    expect(await getJob("newer")).toBeNull();
    expect(cache.revalidateTag).toHaveBeenCalledWith(JOBS_TAG);
    expect(cache.revalidatePath).toHaveBeenCalledWith("/careers/newer");
    expect(cache.revalidatePath).toHaveBeenCalledWith("/sitemap.xml");
  });
});

describe("applyHref", () => {
  it("is the link itself for an https link and a mailto for an address", () => {
    expect(applyHref("https://example.com/apply")).toBe("https://example.com/apply");
    expect(applyHref("jobs@example.com")).toBe("mailto:jobs@example.com");
  });
});
