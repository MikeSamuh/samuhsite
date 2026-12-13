import { beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE, PUT } from "@/app/api/hq-7h3k/content/[page]/route";
import { CONTENT_TAG, getContent } from "@/lib/content/content";
import { DEFAULTS } from "@/lib/content/defaults";
import { SCHEMA } from "@/lib/content/schema";
import { memoryStore, storeKeys } from "../../../../../helpers/store";
import { STAFF, cache, itRefusesStrangers, jsonRequest, params, resetAdmin, signIn } from "../../../_admin";

vi.mock("next/headers", async () => (await import("../../../_admin")).headersModule());
vi.mock("next/cache", async () => (await import("../../../_admin")).cacheModule());

const put = (page: string, body: unknown) => PUT(jsonRequest(`/api/hq-7h3k/content/${page}`, "PUT", body), params({ page }));
const del = (page: string) => DELETE(jsonRequest(`/api/hq-7h3k/content/${page}`, "DELETE"), params({ page }));
const seed = () => memoryStore.set("content:home", { data: { case: { url: "/saved.pdf" } }, updatedAt: "2026-12-03T00:00:00.000Z", updatedBy: STAFF });

beforeEach(() => resetAdmin());

describe("PUT /api/hq-7h3k/content/[page]", () => {
  itRefusesStrangers(() => put("home", { case: { url: "/stranger.pdf" } }), seed);

  it("refuses a stranger before it says whether the page exists", async () => {
    const res = await put("no-such-page", {});
    expect(res.status).toBe(401);
  });

  it("saves the page's document, stamped with who saved it, and revalidates the whole site", async () => {
    await signIn();
    const res = await put("home", { case: { url: "/new-case-study.pdf" } });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(Number.isNaN(Date.parse(body.updatedAt))).toBe(false);
    expect(storeKeys()).toEqual(["content:home"]);
    expect(await memoryStore.get("content:home")).toMatchObject({ data: { case: { url: "/new-case-study.pdf" } }, updatedBy: STAFF });
    expect(cache.revalidateTag).toHaveBeenCalledWith(CONTENT_TAG);
    expect(cache.revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("shows the saved field on the site and the defaults for the rest", async () => {
    await signIn();
    await put("home", { case: { url: "/new-case-study.pdf" } });
    const { home } = await getContent();
    expect(home.case.url).toBe("/new-case-study.pdf");
    expect(home.case.title).toBe(DEFAULTS.home.case.title);
  });

  it("drops sections and fields the schema does not know", async () => {
    await signIn();
    await put("home", { case: { url: "/a.pdf", injected: "x" }, madeUp: { a: "b" } });
    const rec = await memoryStore.get<{ data: Record<string, Record<string, unknown>> }>("content:home");
    expect(rec?.data).toEqual({ case: { url: "/a.pdf" } });
  });

  it("accepts every page in the schema", async () => {
    await signIn();
    for (const page of SCHEMA) expect((await put(page.id, {})).status).toBe(200);
    expect(storeKeys()).toEqual(SCHEMA.map((p) => `content:${p.id}`).sort());
  });

  it.each([["no-such-page"], ["__proto__"], ["HOME"], [""]])("answers 404 to the page %j and saves nothing", async (page) => {
    await signIn();
    const res = await put(page, { case: { url: "/a.pdf" } });
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "No such page" });
    expect(storeKeys()).toEqual([]);
  });

  it("answers 500 to a body that is not JSON", async () => {
    await signIn();
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await put("home", "{ not json");
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "Could not save" });
    expect(error).toHaveBeenCalledOnce();
    expect(storeKeys()).toEqual([]);
  });

  it("answers 500, without the reason, when the store fails", async () => {
    await signIn();
    vi.spyOn(memoryStore, "set").mockRejectedValue(new Error("store down: secret detail"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await put("home", {});
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "Could not save" });
  });
});

describe("DELETE /api/hq-7h3k/content/[page]", () => {
  itRefusesStrangers(() => del("home"), seed);

  it("deletes the page's document, so the defaults show again", async () => {
    await seed();
    await memoryStore.set("content:about", { data: {}, updatedAt: "", updatedBy: STAFF });
    await signIn();
    const res = await del("home");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(storeKeys()).toEqual(["content:about"]);
    expect((await getContent()).home.case.url).toBe(DEFAULTS.home.case.url);
    expect(cache.revalidateTag).toHaveBeenCalledWith(CONTENT_TAG);
  });

  it("answers 404 to a page that does not exist", async () => {
    await seed();
    await signIn();
    const res = await del("no-such-page");
    expect(res.status).toBe(404);
    expect(storeKeys()).toEqual(["content:home"]);
  });
});
