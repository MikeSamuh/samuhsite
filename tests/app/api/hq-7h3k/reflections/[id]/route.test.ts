import { beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE, PATCH } from "@/app/api/hq-7h3k/reflections/[id]/route";
import { REFLECTIONS_TAG, addReflection, listReflections, shownReflections } from "@/lib/admin/reflections";
import { storeKeys } from "../../../../../helpers/store";
import { cache, itRefusesStrangers, jsonRequest, params, resetAdmin, signIn } from "../../../_admin";

vi.mock("next/headers", async () => (await import("../../../_admin")).headersModule());
vi.mock("next/cache", async () => (await import("../../../_admin")).cacheModule());

const patch = (id: string, body: unknown) => PATCH(jsonRequest(`/api/hq-7h3k/reflections/${id}`, "PATCH", body), params({ id }));
const del = (id: string) => DELETE(jsonRequest(`/api/hq-7h3k/reflections/${id}`, "DELETE"), params({ id }));

let id = "";
async function seed() {
  id = (await addReflection({ card: "maze", text: "A visitor's line", by: "visitor", shown: false })).id;
  cache.revalidateTag.mockClear();
}

beforeEach(() => resetAdmin());

describe("PATCH /api/hq-7h3k/reflections/[id]", () => {
  itRefusesStrangers(() => patch(id, { shown: true }), seed);

  it("leaves a visitor's line hidden when it refuses", async () => {
    await seed();
    await patch(id, { shown: true });
    expect(await shownReflections("maze")).toEqual([]);
  });

  it("puts a line on the back of its card, and takes it off", async () => {
    await seed();
    await signIn();
    const res = await patch(id, { shown: true });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.reflection).toMatchObject({ id, card: "maze", text: "A visitor's line", shown: true });
    expect(await shownReflections("maze")).toEqual(["A visitor's line"]);
    expect(cache.revalidateTag).toHaveBeenCalledWith(REFLECTIONS_TAG);

    expect((await (await patch(id, { shown: false })).json()).reflection.shown).toBe(false);
    expect(await shownReflections("maze")).toEqual([]);
  });

  it("changes nothing but shown", async () => {
    await seed();
    await signIn();
    const before = (await listReflections())[0];
    await patch(id, { shown: true, text: "rewritten", card: "mountain", by: "team" });
    expect((await listReflections())[0]).toEqual({ ...before, shown: true });
  });

  it.each([
    ["no shown", {}],
    ["shown as a string", { shown: "true" }],
    ["shown as a number", { shown: 1 }],
    ["a body that is not JSON", "{ not json"],
  ])("answers 400 to %s and changes nothing", async (_name, body) => {
    await seed();
    await signIn();
    const res = await patch(id, body);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "shown must be true or false" });
    expect((await listReflections())[0].shown).toBe(false);
  });

  it("answers 404 to a response that does not exist, and makes none", async () => {
    await signIn();
    const res = await patch("missing", { shown: true });
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "No such response" });
    expect(storeKeys()).toEqual([]);
  });
});

describe("DELETE /api/hq-7h3k/reflections/[id]", () => {
  itRefusesStrangers(() => del(id), seed);

  it("deletes the response and leaves the others", async () => {
    await seed();
    const other = await addReflection({ card: "maze", text: "Another line", by: "team", shown: true });
    await signIn();
    const res = await del(id);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(storeKeys()).toEqual([`reflection:${other.id}`]);
    expect(cache.revalidateTag).toHaveBeenCalledWith(REFLECTIONS_TAG);
  });
});
