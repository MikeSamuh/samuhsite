import { beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE, PUT } from "@/app/api/hq-7h3k/cards/route";
import { CARDS_TAG, defaultCards, getCards } from "@/lib/admin/cards";
import { memoryStore, storeKeys } from "../../../../helpers/store";
import { STAFF, cache, itRefusesStrangers, jsonRequest, resetAdmin, signIn } from "../../_admin";

vi.mock("next/headers", async () => (await import("../../_admin")).headersModule());
vi.mock("next/cache", async () => (await import("../../_admin")).cacheModule());

const PATH = "/api/hq-7h3k/cards";
const ITEMS = [
  { id: "a", name: "First", image: "/a.png" },
  { id: "b", name: "Second", image: "/b.png" },
];
const put = (body: unknown) => PUT(jsonRequest(PATH, "PUT", body));
const seed = () => memoryStore.set("cards:list", { items: ITEMS, updatedAt: "2026-11-06T00:00:00.000Z", updatedBy: STAFF });

beforeEach(() => resetAdmin());

describe("PUT /api/hq-7h3k/cards", () => {
  itRefusesStrangers(() => put({ items: ITEMS }));

  it("saves the whole list in order, stamped with who saved it", async () => {
    await signIn();
    const res = await put({ items: [ITEMS[1], ITEMS[0]] });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.items).toEqual([ITEMS[1], ITEMS[0]]);
    expect(Number.isNaN(Date.parse(body.updatedAt))).toBe(false);
    expect(await memoryStore.get("cards:list")).toMatchObject({ items: [ITEMS[1], ITEMS[0]], updatedBy: STAFF });
    expect(cache.revalidateTag).toHaveBeenCalledWith(CARDS_TAG);
  });

  it.each([
    ["no list", {}, "A list of cards"],
    ["a list that is not one", { items: "cards" }, "A list of cards"],
    ["a card with no drawing", { items: [{ name: "A" }] }, "Card 1 has no drawing"],
    ["a card with no name", { items: [ITEMS[0], { image: "/b.png" }] }, "Card 2 has no name"],
  ])("answers 400 to %s and saves nothing", async (_name, body, message) => {
    await signIn();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await put(body);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: message });
    expect(storeKeys()).toEqual([]);
  });

  it("answers 500 to a body that is not JSON", async () => {
    await signIn();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await put("{ not json");
    expect(res.status).toBe(500);
    expect(storeKeys()).toEqual([]);
  });

  it("answers 500 with the reason when the store fails", async () => {
    await signIn();
    vi.spyOn(memoryStore, "set").mockRejectedValue(new Error("store down"));
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await put({ items: ITEMS });
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "store down" });
    expect(error).toHaveBeenCalledOnce();
  });
});

describe("DELETE /api/hq-7h3k/cards", () => {
  itRefusesStrangers(() => DELETE(), seed);

  it("deletes the saved list, so the two cards in the code show again", async () => {
    await seed();
    await signIn();
    const res = await DELETE();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(storeKeys()).toEqual([]);
    expect(await getCards()).toEqual(defaultCards());
    expect(cache.revalidateTag).toHaveBeenCalledWith(CARDS_TAG);
  });
});
