import { beforeEach, describe, expect, it, vi } from "vitest";
import { CARDS_TAG, cardsMeta, defaultCards, getCards, resetCards, saveCards } from "@/lib/admin/cards";
import { landingPage } from "@/lib/landing";
import { SITE } from "@/lib/site";
import { memoryStore, storeKeys } from "../../helpers/store";
import { STAFF, cache, resetAdmin } from "../../app/api/_admin";

vi.mock("next/cache", async () => (await import("../../app/api/_admin")).cacheModule());

const KEY = "cards:list";
const PAGE = landingPage("metaphor-cards")!.path;

beforeEach(() => resetAdmin());

describe("the default cards", () => {
  it("are the ones in site.ts: name and drawing, with ids site-0, site-1, ...", () => {
    const fromSite = SITE.copy?.cards ?? [];
    expect(fromSite.length).toBeGreaterThan(0);
    expect(defaultCards()).toEqual(fromSite.map(([name, , image], i) => ({ id: `site-${i}`, name, image })));
  });

  it("show while no list has been saved", async () => {
    expect(await getCards()).toEqual(defaultCards());
    expect(await cardsMeta()).toBeNull();
  });
});

describe("saveCards", () => {
  it("stores the list in order under cards:list, with when and who, and revalidates the deck's page", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-06T12:00:00.000Z"));
    const items = await saveCards(
      [
        { id: "second", name: "  Second  ", image: " /b.png " },
        { id: "first", name: "First", image: "/a.png" },
      ],
      STAFF,
    );
    expect(items).toEqual([
      { id: "second", name: "Second", image: "/b.png" },
      { id: "first", name: "First", image: "/a.png" },
    ]);
    expect(storeKeys()).toEqual([KEY]);
    expect(await memoryStore.get(KEY)).toEqual({ items, updatedAt: "2026-11-06T12:00:00.000Z", updatedBy: STAFF });
    expect(await getCards()).toEqual(items);
    expect(await cardsMeta()).toEqual({ updatedAt: "2026-11-06T12:00:00.000Z", updatedBy: STAFF });
    expect(cache.revalidateTag).toHaveBeenCalledWith(CARDS_TAG);
    expect(cache.revalidatePath).toHaveBeenCalledWith(PAGE);
  });

  it("makes an id for a card that has none, or one outside a-z, 0-9 and hyphens", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const stamp = Date.now().toString(36);
    const items = await saveCards(
      [
        { name: "No id", image: "/a.png" },
        { id: "Has Spaces", name: "Bad id", image: "/b.png" },
        { id: "x".repeat(41), name: "Long id", image: "/c.png" },
        { id: "x".repeat(40), name: "Kept", image: "/d.png" },
      ],
      STAFF,
    );
    expect(items.map((c) => c.id)).toEqual([`card-${stamp}-0`, `card-${stamp}-1`, `card-${stamp}-2`, "x".repeat(40)]);
  });

  it("keeps only id, name and image", async () => {
    const items = await saveCards([{ id: "a", name: "A", image: "/a.png", onclick: "x", extra: 1 }], STAFF);
    expect(items).toEqual([{ id: "a", name: "A", image: "/a.png" }]);
  });

  it("saves an empty list as an empty deck, not the defaults", async () => {
    expect(await saveCards([], STAFF)).toEqual([]);
    expect(await getCards()).toEqual([]);
  });

  it.each([[undefined], [null], ["cards"], [{ items: [] }]])("refuses %j: it is not a list", async (input) => {
    await expect(saveCards(input, STAFF)).rejects.toThrow("A list of cards");
    expect(storeKeys()).toEqual([]);
    expect(cache.revalidateTag).not.toHaveBeenCalled();
  });

  it("refuses a card with no drawing, naming its place in the list", async () => {
    await expect(saveCards([{ name: "A", image: "/a.png" }, { name: "B", image: "   " }], STAFF)).rejects.toThrow("Card 2 has no drawing");
    await expect(saveCards([{ name: "A", image: 7 }], STAFF)).rejects.toThrow("Card 1 has no drawing");
    expect(storeKeys()).toEqual([]);
  });

  it("refuses a card with no name, naming its place in the list", async () => {
    await expect(saveCards([{ name: " ", image: "/a.png" }], STAFF)).rejects.toThrow("Card 1 has no name");
    await expect(saveCards([null], STAFF)).rejects.toThrow("Card 1 has no drawing");
    expect(storeKeys()).toEqual([]);
  });
});

describe("resetCards", () => {
  it("deletes the saved list, so the defaults show, and revalidates", async () => {
    await saveCards([{ id: "a", name: "A", image: "/a.png" }], STAFF);
    resetAdmin();
    await resetCards();
    expect(storeKeys()).toEqual([]);
    expect(await getCards()).toEqual(defaultCards());
    expect(cache.revalidateTag).toHaveBeenCalledWith(CARDS_TAG);
    expect(cache.revalidatePath).toHaveBeenCalledWith(PAGE);
  });
});
