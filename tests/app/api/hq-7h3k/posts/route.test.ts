import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/hq-7h3k/posts/route";
import { INSIGHTS_TAG, getStoredPost, savePost } from "@/lib/admin/posts";
import { storeKeys } from "../../../../helpers/store";
import { STAFF, cache, itRefusesStrangers, jsonRequest, resetAdmin, signIn } from "../../_admin";

vi.mock("next/headers", async () => (await import("../../_admin")).headersModule());
vi.mock("next/cache", async () => (await import("../../_admin")).cacheModule());

const post = (body: unknown) => POST(jsonRequest("/api/hq-7h3k/posts", "POST", body));

beforeEach(() => resetAdmin());

describe("POST /api/hq-7h3k/posts", () => {
  itRefusesStrangers(() => post({ title: "From a stranger", status: "published", date: "2026-10-21" }));

  it("creates a post from its title, stamped with who wrote it", async () => {
    await signIn();
    const res = await post({ title: "A New Post", status: "published", date: "2026-10-21", html: "<p>Body</p><script>bad()</script>" });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.post).toMatchObject({ slug: "a-new-post", title: "A New Post", status: "published", html: "<p>Body</p>", updatedBy: STAFF });
    expect(storeKeys()).toEqual(["post:a-new-post"]);
    expect(cache.revalidateTag).toHaveBeenCalledWith(INSIGHTS_TAG);
  });

  it("takes the author from the session, not from the body", async () => {
    await signIn();
    const body = await (await post({ title: "A Post", updatedBy: "someone-else@example.com", createdAt: "2020-01-01T00:00:00.000Z" })).json();
    expect(body.post.updatedBy).toBe(STAFF);
    expect(body.post.createdAt).not.toBe("2020-01-01T00:00:00.000Z");
  });

  it("answers 409 to a slug that is taken, and leaves the post there alone", async () => {
    await signIn();
    await savePost({ slug: "taken", title: "The original" }, STAFF);
    const res = await post({ slug: "taken", title: "A replacement" });
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "A post with that slug already exists" });
    expect((await getStoredPost("taken"))?.title).toBe("The original");
  });

  it.each([
    ["no title", {}],
    ["a blank title", { title: "   " }],
    ["a body that is not JSON", "{ not json"],
  ])("answers 400 to %s and stores nothing", async (_name, body) => {
    await signIn();
    const res = await post(body);
    expect(res.status).toBe(400);
    expect((await res.json()).error).toEqual(expect.any(String));
    expect(storeKeys()).toEqual([]);
  });

  it("names what is missing", async () => {
    await signIn();
    expect(await (await post({})).json()).toEqual({ error: "A post needs a title." });
  });

  // Current behaviour, reported as a bug (src/app/api/hq-7h3k/posts/route.ts:13).
  // The check for a taken slug reads the slug as it was sent and only when
  // one was sent. The save then slugifies it, or makes it from the title.
  // So a new post whose title or unslugified slug comes to an address that
  // is taken replaces the post there, where the jobs route answers 409.
  it("replaces an existing post when only the title comes to the same slug", async () => {
    await signIn();
    await savePost({ title: "Same Title", summary: "the original" }, STAFF);
    const res = await post({ title: "Same Title", summary: "the newcomer" });
    expect(res.status).toBe(200);
    expect((await getStoredPost("same-title"))?.summary).toBe("the newcomer");
  });

  it("replaces an existing post when the slug sent is not yet slugified", async () => {
    await signIn();
    await savePost({ slug: "taken", title: "The original" }, STAFF);
    const res = await post({ slug: "Taken", title: "A replacement" });
    expect(res.status).toBe(200);
    expect((await getStoredPost("taken"))?.title).toBe("A replacement");
  });

  it.todo("answers 409 when the title, or the slug once slugified, comes to a slug that is taken");
});
