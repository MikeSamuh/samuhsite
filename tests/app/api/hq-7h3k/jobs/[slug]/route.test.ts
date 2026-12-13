import { beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE, PUT } from "@/app/api/hq-7h3k/jobs/[slug]/route";
import { JOBS_TAG, getJob, openJobs, saveJob } from "@/lib/admin/jobs";
import { storeKeys } from "../../../../../helpers/store";
import { STAFF, cache, itRefusesStrangers, jsonRequest, params, resetAdmin, signIn } from "../../../_admin";

vi.mock("next/headers", async () => (await import("../../../_admin")).headersModule());
vi.mock("next/cache", async () => (await import("../../../_admin")).cacheModule());

const put = (slug: string, body: unknown) => PUT(jsonRequest(`/api/hq-7h3k/jobs/${slug}`, "PUT", body), params({ slug }));
const del = (slug: string) => DELETE(jsonRequest(`/api/hq-7h3k/jobs/${slug}`, "DELETE"), params({ slug }));

async function seed() {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-06T10:00:00.000Z"));
  await saveJob({ title: "Team Coach", summary: "the original" }, "author@example.com");
  vi.useRealTimers();
  cache.revalidateTag.mockClear();
  cache.revalidatePath.mockClear();
}

beforeEach(() => resetAdmin());

describe("PUT /api/hq-7h3k/jobs/[slug]", () => {
  itRefusesStrangers(() => put("team-coach", { title: "Team Coach", status: "open", apply: "stranger@example.com" }), seed);

  it("leaves the posting a draft when it refuses", async () => {
    await seed();
    await put("team-coach", { title: "Team Coach", status: "open", apply: "stranger@example.com" });
    expect(await getJob("team-coach")).toMatchObject({ status: "draft", apply: "", summary: "the original" });
    expect(await openJobs()).toEqual([]);
  });

  it("saves the posting, keeps when it was created, and stamps who saved it", async () => {
    await seed();
    await signIn();
    const res = await put("team-coach", { slug: "team-coach", title: "Team Coach", status: "open", apply: "https://example.com/apply" });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.job).toMatchObject({ slug: "team-coach", status: "open", apply: "https://example.com/apply", createdAt: "2026-11-06T10:00:00.000Z", updatedBy: STAFF });
    expect(await getJob("team-coach")).toEqual(body.job);
    expect(cache.revalidateTag).toHaveBeenCalledWith(JOBS_TAG);
    expect(cache.revalidatePath).toHaveBeenCalledWith("/sitemap.xml");
  });

  it("moves the posting when its slug changes: the old key goes", async () => {
    await seed();
    await signIn();
    const res = await put("team-coach", { slug: "senior-team-coach", title: "Senior Team Coach" });
    expect(res.status).toBe(200);
    expect(storeKeys()).toEqual(["job:senior-team-coach"]);
    expect((await getJob("senior-team-coach"))?.createdAt).toBe("2026-11-06T10:00:00.000Z");
    expect(cache.revalidatePath).toHaveBeenCalledWith("/careers/team-coach");
    expect(cache.revalidatePath).toHaveBeenCalledWith("/careers/senior-team-coach");
  });

  it.each([
    ["no title", {}],
    ["an open posting with no way to apply", { title: "Team Coach", status: "open" }],
    ["a body that is not JSON", "{ not json"],
  ])("answers 400 to %s and leaves the posting as it was", async (_name, body) => {
    await seed();
    await signIn();
    const res = await put("team-coach", body);
    expect(res.status).toBe(400);
    expect((await res.json()).error).toEqual(expect.any(String));
    expect(await getJob("team-coach")).toMatchObject({ status: "draft", summary: "the original" });
  });
});

describe("DELETE /api/hq-7h3k/jobs/[slug]", () => {
  itRefusesStrangers(() => del("team-coach"), seed);

  it("deletes the posting", async () => {
    await seed();
    await saveJob({ title: "Another" }, STAFF);
    await signIn();
    const res = await del("team-coach");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(storeKeys()).toEqual(["job:another"]);
    expect(cache.revalidatePath).toHaveBeenCalledWith("/careers/team-coach");
  });
});
