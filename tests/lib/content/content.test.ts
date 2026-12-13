import { beforeEach, describe, expect, it, vi } from "vitest";
import { store } from "@/lib/admin/store";
import { CONTENT_TAG, cleanPage, contentMeta, getContent, getPageContent, resetPageContent, savePageContent, type ContentRecord } from "@/lib/content/content";
import { DEFAULTS, type PageKey } from "@/lib/content/defaults";
import { storeKeys, ttlOf } from "../../helpers/store";

const cache = vi.hoisted(() => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }));
vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn, revalidatePath: cache.revalidatePath, revalidateTag: cache.revalidateTag }));

const record = (data: Record<string, unknown>): ContentRecord => ({ data, updatedAt: "2026-12-01T09:00:00.000Z", updatedBy: "mike@example.com" });

beforeEach(() => {
  cache.revalidatePath.mockClear();
  cache.revalidateTag.mockClear();
});

describe("getContent", () => {
  it("is the defaults, every page, when nothing has been saved", async () => {
    expect(await getContent()).toEqual(DEFAULTS);
  });

  it("reads each page's document under content:<page>", async () => {
    const get = vi.spyOn(store(), "get");
    await getContent();
    expect(get.mock.calls.map(([key]) => key).sort()).toEqual(Object.keys(DEFAULTS).map((p) => `content:${p}`).sort());
  });

  it("lays a saved field over its default and leaves the rest of the section, and the other pages, as they are", async () => {
    await store().set("content:home", record({ hero: { title: "A new headline" } }));
    const content = await getContent();
    expect(content.home.hero).toEqual({ ...DEFAULTS.home.hero, title: "A new headline" });
    expect(content.home.faq).toEqual(DEFAULTS.home.faq);
    expect(content.about).toEqual(DEFAULTS.about);
  });

  it("shows a field saved empty as empty: it was emptied on purpose", async () => {
    await store().set("content:home", record({ hero: { lede: "" }, faq: { items: [] } }));
    const { home } = await getContent();
    expect(home.hero.lede).toBe("");
    expect(home.faq.items).toEqual([]);
  });

  it("takes a saved list whole, in place of the default list", async () => {
    const items = [{ q: "One?", a: "Yes." }];
    await store().set("content:home", record({ faq: { items } }));
    expect((await getContent()).home.faq.items).toEqual(items);
  });

  it("ignores a saved section the code does not have, and a section that is not an object", async () => {
    await store().set("content:home", record({ nowhere: { title: "x" }, hero: "not a section", thesis: null }));
    const { home } = await getContent();
    expect(home).toEqual(DEFAULTS.home);
    expect(home).not.toHaveProperty("nowhere");
  });

  it("does not change DEFAULTS when a page has saved words", async () => {
    const before = JSON.stringify(DEFAULTS);
    await store().set("content:home", record({ hero: { title: "A new headline" } }));
    await getContent();
    expect(JSON.stringify(DEFAULTS)).toBe(before);
  });
});

describe("getPageContent", () => {
  it("is one page of the same content", async () => {
    await store().set("content:about", record({ head: { title: "About us" } }));
    expect(await getPageContent("about")).toEqual((await getContent()).about);
    expect((await getPageContent("about")).head.title).toBe("About us");
    expect(await getPageContent("home")).toEqual(DEFAULTS.home);
  });
});

describe("contentMeta", () => {
  it("is null for a page nobody has saved", async () => {
    expect(await contentMeta("home")).toBeNull();
  });

  it("is when the page was saved and by whom, without the words", async () => {
    await store().set("content:home", record({ hero: { title: "x" } }));
    expect(await contentMeta("home")).toEqual({ updatedAt: "2026-12-01T09:00:00.000Z", updatedBy: "mike@example.com" });
    expect(await contentMeta("about")).toBeNull();
  });
});

describe("cleanPage", () => {
  it("stops at a page that has no schema", () => {
    expect(() => cleanPage("nowhere" as PageKey, {})).toThrow("no schema for nowhere");
  });

  it("is empty for input that is not an object", () => {
    for (const input of [null, undefined, "words", 7]) expect(cleanPage("home", input)).toEqual({});
  });

  it("keeps the sections and fields the schema knows, and drops the rest", () => {
    expect(cleanPage("home", { hero: { title: "A headline", onclick: "x" }, nowhere: { title: "x" } })).toEqual({ hero: { title: "A headline" } });
  });

  it("leaves out a section or a field the input left out, so it keeps showing its default", () => {
    const cleaned = cleanPage("home", { hero: { title: "A headline" } });
    expect(Object.keys(cleaned)).toEqual(["hero"]);
    expect(Object.keys(cleaned.hero)).toEqual(["title"]);
  });

  it("keeps a field sent empty", () => {
    expect(cleanPage("home", { hero: { lede: "" } })).toEqual({ hero: { lede: "" } });
  });

  it("drops a section that is not an object", () => {
    expect(cleanPage("home", { hero: "words", thesis: null, tool: 3 })).toEqual({});
  });

  it("makes a text field that is not text empty", () => {
    expect(cleanPage("home", { hero: { title: 7, lede: null, ctaPrimary: ["a"], ctaSecondary: { a: 1 } } })).toEqual({
      hero: { title: "", lede: "", ctaPrimary: "", ctaSecondary: "" },
    });
  });

  it("makes a list that is not a list empty", () => {
    expect(cleanPage("home", { faq: { items: "one, two" } })).toEqual({ faq: { items: [] } });
  });

  it("keeps a list's rows to the fields a row has, each as text, and drops what is not a row", () => {
    const items = [{ q: "One?", a: "Yes.", extra: "x" }, "not a row", null, { q: 2 }, {}];
    expect(cleanPage("home", { faq: { items } })).toEqual({
      faq: { items: [{ q: "One?", a: "Yes." }, { q: "", a: "" }, { q: "", a: "" }] },
    });
  });

  it("accepts every page's defaults as they are", () => {
    for (const page of Object.keys(DEFAULTS) as PageKey[]) {
      const cleaned = cleanPage(page, DEFAULTS[page]);
      for (const [section, row] of Object.entries(cleaned)) {
        for (const [field, value] of Object.entries(row)) {
          expect(value, `${page}.${section}.${field}`).toEqual((DEFAULTS[page] as Record<string, Record<string, unknown>>)[section][field]);
        }
      }
    }
  });
});

describe("savePageContent", () => {
  it("stores the cleaned words under content:<page>, with who saved them and when, to keep", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-13T12:00:00.000Z") });
    await savePageContent("home", { hero: { title: "A headline", junk: 1 }, nowhere: {} }, "mike@example.com");
    expect(storeKeys()).toEqual(["content:home"]);
    expect(await store().get("content:home")).toEqual({
      data: { hero: { title: "A headline" } },
      updatedAt: "2026-12-13T12:00:00.000Z",
      updatedBy: "mike@example.com",
    });
    expect(ttlOf("content:home")).toBeUndefined();
  });

  it("shows on the site, and in the admin's last-saved line", async () => {
    await savePageContent("home", { hero: { title: "A headline" } }, "mike@example.com");
    expect((await getPageContent("home")).hero.title).toBe("A headline");
    expect((await contentMeta("home"))?.updatedBy).toBe("mike@example.com");
  });

  it("replaces what was saved before: a field left out goes back to its default", async () => {
    await savePageContent("home", { hero: { title: "First", lede: "A lede" } }, "a@example.com");
    await savePageContent("home", { hero: { title: "Second" } }, "b@example.com");
    const hero = (await getPageContent("home")).hero;
    expect(hero.title).toBe("Second");
    expect(hero.lede).toBe(DEFAULTS.home.hero.lede);
  });

  it("revalidates the content tag and the whole tree", async () => {
    await savePageContent("home", {}, "mike@example.com");
    expect(cache.revalidateTag).toHaveBeenCalledTimes(1);
    expect(cache.revalidateTag.mock.calls[0][0]).toBe(CONTENT_TAG);
    expect(cache.revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("saves nothing, and revalidates nothing, for a page with no schema", async () => {
    await expect(savePageContent("nowhere" as PageKey, {}, "mike@example.com")).rejects.toThrow("no schema for nowhere");
    expect(storeKeys()).toEqual([]);
    expect(cache.revalidateTag).not.toHaveBeenCalled();
  });
});

describe("resetPageContent", () => {
  it("removes the page's document, so the page is its defaults again, and leaves the others", async () => {
    await savePageContent("home", { hero: { title: "A headline" } }, "mike@example.com");
    await savePageContent("about", { head: { title: "About us" } }, "mike@example.com");
    await resetPageContent("home");
    expect(storeKeys()).toEqual(["content:about"]);
    expect(await getPageContent("home")).toEqual(DEFAULTS.home);
    expect(await contentMeta("home")).toBeNull();
  });

  it("revalidates the content tag and the whole tree", async () => {
    await resetPageContent("home");
    expect(cache.revalidateTag.mock.calls[0][0]).toBe(CONTENT_TAG);
    expect(cache.revalidatePath).toHaveBeenCalledWith("/", "layout");
  });
});
