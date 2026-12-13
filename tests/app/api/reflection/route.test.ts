import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/reflection/route";
import { addReflection, listReflections } from "@/lib/admin/reflections";
import { memoryStore, storeKeys } from "../../../helpers/store";
import { ORIGIN, jsonRequest, resetAdmin } from "../_admin";

vi.mock("next/cache", async () => (await import("../_admin")).cacheModule());

beforeEach(() => resetAdmin());

const get = (query: string) => GET(new Request(`${ORIGIN}/api/reflection${query}`));
const post = (body: unknown, headers?: Record<string, string>) => POST(jsonRequest("/api/reflection", "POST", body, headers));

describe("GET /api/reflection", () => {
  it("gives a card the words the team chose to show, and never a hidden line", async () => {
    await addReflection({ card: "maze", text: "shown", by: "visitor", shown: true });
    await addReflection({ card: "maze", text: "hidden", by: "visitor", shown: false });
    await addReflection({ card: "mountain", text: "another card", by: "team", shown: true });
    const res = await get("?card=maze");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ responses: ["shown"] });
  });

  it("sends the words alone: no id, no time, no author", async () => {
    await addReflection({ card: "maze", text: "shown", by: "visitor", shown: true });
    const body = await (await get("?card=maze")).json();
    expect(body.responses.every((r: unknown) => typeof r === "string")).toBe(true);
  });

  it("trims the card name", async () => {
    await addReflection({ card: "maze", text: "shown", by: "visitor", shown: true });
    expect(await (await get("?card=%20maze%20")).json()).toEqual({ responses: ["shown"] });
  });

  it.each([[""], ["?card="], ["?card=%20%20"]])("answers an empty list to %j without reading the store", async (query) => {
    const list = vi.spyOn(memoryStore, "list");
    expect(await (await get(query)).json()).toEqual({ responses: [] });
    expect(list).not.toHaveBeenCalled();
  });
});

describe("POST /api/reflection", () => {
  it("stores a visitor's line hidden, with the card, the words and the time and nothing else", async () => {
    const res = await post({ card: "  maze ", text: "  We are all moving.  " }, { "x-forwarded-for": "203.0.113.9", "user-agent": "a browser", cookie: "id=1" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    const all = await listReflections();
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ card: "maze", text: "We are all moving.", by: "visitor", shown: false });
    expect(Object.keys(all[0]).sort()).toEqual(["by", "card", "createdAt", "id", "shown", "text"]);
    const raw = JSON.stringify(await memoryStore.get(storeKeys()[0]));
    expect(raw).not.toContain("203.0.113.9");
    expect(raw).not.toContain("a browser");
  });

  it("cannot be made to arrive shown or as the team", async () => {
    await post({ card: "maze", text: "Words here", shown: true, by: "team" });
    expect((await listReflections())[0]).toMatchObject({ shown: false, by: "visitor" });
  });

  it("answers ok to a filled honeypot and stores nothing", async () => {
    const res = await post({ card: "maze", text: "Buy now", company_website: "https://spam.example" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(storeKeys()).toEqual([]);
  });

  it("answers 400 to a body that is not JSON", async () => {
    const res = await post("{ not json");
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ ok: false });
  });

  it.each([
    ["no card", { text: "Words here" }],
    ["a blank card", { card: "   ", text: "Words here" }],
    ["a card name over 120 characters", { card: "c".repeat(121), text: "Words here" }],
    ["no text", { card: "maze" }],
    ["text of one character", { card: "maze", text: " a " }],
    ["text over 600 characters", { card: "maze", text: "t".repeat(601) }],
    ["text that is not a string", { card: "maze", text: 7 }],
  ])("answers 400 to %s and stores nothing", async (_name, body) => {
    const res = await post(body);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ ok: false });
    expect(storeKeys()).toEqual([]);
  });

  it("accepts the longest card name and text allowed", async () => {
    expect((await post({ card: "c".repeat(120), text: "t".repeat(600) })).status).toBe(200);
    expect((await post({ card: "c", text: "ab" })).status).toBe(200);
    expect(storeKeys()).toHaveLength(2);
  });

  it("answers 500 when the store fails", async () => {
    vi.spyOn(memoryStore, "set").mockRejectedValue(new Error("store down"));
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await post({ card: "maze", text: "Words here" });
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ ok: false });
    expect(error).toHaveBeenCalledOnce();
  });
});
