import { beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE, PUT } from "@/app/api/hq-7h3k/posts/[slug]/route";
import { INSIGHTS_TAG, getStoredPost, savePost } from "@/lib/admin/posts";
import { storeKeys } from "../../../../../helpers/store";
import { STAFF, cache, itRefusesStrangers, jsonRequest, params, resetAdmin, signIn } from "../../../_admin";

vi.mock("next/headers", async () => (await import("../../../_admin")).headersModule());
vi.mock("next/cache", async () => (await import("../../../_admin")).cacheModule());

const put = (slug: string, body: unknown) => PUT(jsonRequest(`/api/hq-7h3k/posts/${slug}`, "PUT", body), params({ slug }));
const del = (slug: string) => DELETE(jsonRequest(`/api/hq-7h3k/posts/${slug}`, "DELETE"), params({ slug }));

async function seed() {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-10-21T08:00:00.000Z"));
  await savePost({ title: "A Post", summary: "the original", status: "published", date: "2026-10-21" }, "author@example.com");
  vi.useRealTimers();
  cache.revalidateTag.mockClear();
  cache.revalidatePath.mockClear();
}

beforeEach(() => resetAdmin());

describe("PUT /api/hq-7h3k/posts/[slug]", () => {
  itRefusesStrangers(() => put("a-post", { title: "A Post", summary: "from a stranger" }), seed);

  it("leaves the post as it was when it refuses", async () => {
    await seed();
    await put("a-post", { title: "A Post", summary: "from a stranger" });
    expect((await getStoredPost("a-post"))?.summary).toBe("the original");
  });

  it("saves the post, keeps when it was created, and stamps who saved it", async () => {
    await seed();
    await signIn();
    const res = await put("a-post", { slug: "a-post", title: "A Post", summary: "edited", html: '<p onclick="x()">Body</p>' });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.post).toMatchObject({ slug: "a-post", summary: "edited", html: "<p>Body</p>", createdAt: "2026-10-21T08:00:00.000Z", updatedBy: STAFF });
    expect(await getStoredPost("a-post")).toEqual(body.post);
    expect(cache.revalidatePath).toHaveBeenCalledWith("/insights/a-post");
  });

  it("moves the post when its slug changes: the old key goes", async () => {
    await seed();
    await signIn();
    const res = await put("a-post", { slug: "renamed", title: "A Post" });
    expect(res.status).toBe(200);
    expect(storeKeys()).toEqual(["post:renamed"]);
    expect((await getStoredPost("renamed"))?.createdAt).toBe("2026-10-21T08:00:00.000Z");
    expect(cache.revalidatePath).toHaveBeenCalledWith("/insights/a-post");
    expect(cache.revalidatePath).toHaveBeenCalledWith("/insights/renamed");
  });

  it("makes the admin copy of a file post on its first save", async () => {
    await signIn();
    const res = await put("from-a-file", { slug: "from-a-file", title: "From a file" });
    expect(res.status).toBe(200);
    expect(storeKeys()).toEqual(["post:from-a-file"]);
  });

  it.each([
    ["no title", {}],
    ["a body that is not JSON", "{ not json"],
  ])("answers 400 to %s and leaves the post as it was", async (_name, body) => {
    await seed();
    await signIn();
    const res = await put("a-post", body);
    expect(res.status).toBe(400);
    expect((await res.json()).error).toEqual(expect.any(String));
    expect((await getStoredPost("a-post"))?.summary).toBe("the original");
  });
});

describe("DELETE /api/hq-7h3k/posts/[slug]", () => {
  itRefusesStrangers(() => del("a-post"), seed);

  it("deletes the stored copy", async () => {
    await seed();
    await savePost({ title: "Another" }, STAFF);
    await signIn();
    const res = await del("a-post");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(storeKeys()).toEqual(["post:another"]);
    expect(cache.revalidateTag).toHaveBeenCalledWith(INSIGHTS_TAG);
  });

  it("answers ok for a post that is not stored", async () => {
    await signIn();
    const res = await del("missing");
    expect(res.status).toBe(200);
    expect(storeKeys()).toEqual([]);
  });
});
