import { beforeEach, describe, expect, it, vi } from "vitest";
import { REFLECTIONS_TAG, addReflection, deleteReflection, listReflections, setReflectionShown, shownReflections } from "@/lib/admin/reflections";
import { memoryStore, storeKeys } from "../../helpers/store";
import { cache, resetAdmin } from "../../app/api/_admin";

vi.mock("next/cache", async () => (await import("../../app/api/_admin")).cacheModule());

beforeEach(() => resetAdmin());

describe("reflections", () => {
  it("stores one document per response under reflection:<id>, with the card, the words and the time", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-10-23T09:00:00.000Z"));
    const r = await addReflection({ card: "Bottom of the mountain", text: "We agree on the summit.", by: "visitor", shown: false });
    expect(r.id).toMatch(/^[a-z0-9]+-[a-z0-9]{1,6}$/);
    expect(storeKeys()).toEqual([`reflection:${r.id}`]);
    expect(await memoryStore.get(`reflection:${r.id}`)).toEqual({
      id: r.id,
      card: "Bottom of the mountain",
      text: "We agree on the summit.",
      by: "visitor",
      shown: false,
      createdAt: "2026-10-23T09:00:00.000Z",
    });
    expect(cache.revalidateTag).toHaveBeenCalledWith(REFLECTIONS_TAG);
  });

  it("gives two responses in the same millisecond different ids", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const a = await addReflection({ card: "c", text: "one", by: "visitor", shown: false });
    const b = await addReflection({ card: "c", text: "two", by: "visitor", shown: false });
    expect(a.id).not.toBe(b.id);
    expect(storeKeys()).toHaveLength(2);
  });

  it("lists every response, newest first", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-10-23T09:00:00.000Z"));
    await addReflection({ card: "c", text: "older", by: "visitor", shown: false });
    vi.setSystemTime(new Date("2026-10-24T09:00:00.000Z"));
    await addReflection({ card: "c", text: "newer", by: "team", shown: true });
    expect((await listReflections()).map((r) => r.text)).toEqual(["newer", "older"]);
  });

  it("shows a response on its card, and takes it off again", async () => {
    const r = await addReflection({ card: "c", text: "words", by: "visitor", shown: false });
    cache.revalidateTag.mockClear();
    expect(await setReflectionShown(r.id, true)).toEqual({ ...r, shown: true });
    expect((await memoryStore.get<{ shown: boolean }>(`reflection:${r.id}`))?.shown).toBe(true);
    expect(cache.revalidateTag).toHaveBeenCalledWith(REFLECTIONS_TAG);
    expect((await setReflectionShown(r.id, false))?.shown).toBe(false);
  });

  it("answers null for a response that does not exist, and writes nothing", async () => {
    expect(await setReflectionShown("missing", true)).toBeNull();
    expect(storeKeys()).toEqual([]);
    expect(cache.revalidateTag).not.toHaveBeenCalled();
  });

  it("deletes a response", async () => {
    const r = await addReflection({ card: "c", text: "words", by: "visitor", shown: true });
    cache.revalidateTag.mockClear();
    await deleteReflection(r.id);
    expect(storeKeys()).toEqual([]);
    expect(cache.revalidateTag).toHaveBeenCalledWith(REFLECTIONS_TAG);
  });

  it("gives a card only the words the team chose to show for it, newest first", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-10-23T09:00:00.000Z"));
    await addReflection({ card: "maze", text: "shown, older", by: "visitor", shown: true });
    vi.setSystemTime(new Date("2026-10-24T09:00:00.000Z"));
    await addReflection({ card: "maze", text: "hidden", by: "visitor", shown: false });
    vi.setSystemTime(new Date("2026-10-25T09:00:00.000Z"));
    await addReflection({ card: "maze", text: "shown, newer", by: "team", shown: true });
    await addReflection({ card: "mountain", text: "another card", by: "visitor", shown: true });
    expect(await shownReflections("maze")).toEqual(["shown, newer", "shown, older"]);
    expect(await shownReflections("mountain")).toEqual(["another card"]);
    expect(await shownReflections("unknown")).toEqual([]);
  });
});
