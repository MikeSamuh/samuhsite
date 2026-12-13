import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET, dynamic } from "@/app/og.png/route";
import { lockedCombo } from "@/lib/layout";
import { TAGLINE } from "@/lib/seo";
import { SITE } from "@/lib/site";
import { cssVars } from "@/lib/tokens";

const og = vi.hoisted(() => ({ calls: [] as { element: unknown; options: unknown }[] }));

vi.mock("next/og", () => ({
  ImageResponse: class {
    constructor(element: unknown, options: unknown) {
      og.calls.push({ element, options });
    }
  },
}));

const MARCELLUS = "https://github.com/google/fonts/raw/main/ofl/marcellus/Marcellus-Regular.ttf";
const FONT = new Uint8Array([0, 1, 0, 0]).buffer;

interface Element {
  type: string;
  props: { style?: Record<string, unknown>; children?: unknown; src?: string; width?: number; height?: number; alt?: string };
}
interface Options {
  width: number;
  height: number;
  fonts?: { name: string; data: ArrayBuffer; style: string; weight: number }[];
}

/** every element in the card, the root first */
function flatten(node: unknown): Element[] {
  if (Array.isArray(node)) return node.flatMap(flatten);
  if (!node || typeof node !== "object" || !("props" in node)) return [];
  const element = node as Element;
  return [element, ...flatten(element.props.children)];
}

/** every string the card shows */
function words(node: unknown): string[] {
  return flatten(node).flatMap((e) => (typeof e.props.children === "string" ? [e.props.children] : []));
}

const vars = cssVars(lockedCombo(SITE.layout.bg)) as Record<string, string>;

async function draw() {
  const response = await GET();
  expect(og.calls).toHaveLength(1);
  return { response, root: og.calls[0].element as Element, options: og.calls[0].options as Options };
}

beforeEach(() => {
  og.calls.length = 0;
});

describe("GET /og.png", () => {
  it("is drawn once at build", () => {
    expect(dynamic).toBe("force-static");
  });

  it("draws one card, 1200 by 630, and answers with it", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(FONT)));
    const { response, options } = await draw();
    expect(response.constructor.name).toBe("ImageResponse");
    expect(options.width).toBe(1200);
    expect(options.height).toBe(630);
  });

  it("fetches the display face, from that one address only, and sets the card in it", async () => {
    const fetchMock = vi.fn(async () => new Response(FONT));
    vi.stubGlobal("fetch", fetchMock);
    const { root, options } = await draw();
    expect(fetchMock.mock.calls).toEqual([[MARCELLUS]]);
    expect(root.props.style?.fontFamily).toBe("Marcellus");
    expect(options.fonts).toHaveLength(1);
    expect(options.fonts?.[0]).toMatchObject({ name: "Marcellus", style: "normal", weight: 400 });
    expect(new Uint8Array(options.fonts![0].data)).toEqual(new Uint8Array(FONT));
  });

  it.each([
    ["the font cannot be reached", () => Promise.reject(new Error("offline"))],
    ["the font's host answers an error", async () => new Response("not found", { status: 404 })],
  ])("falls back to a serif, with no font attached, when %s", async (_name, answer) => {
    vi.stubGlobal("fetch", vi.fn(answer));
    const { root, options } = await draw();
    expect(root.props.style?.fontFamily).toBe("serif");
    expect(options.fonts).toBeUndefined();
  });

  it("takes its colours from the locked combo on the site's backdrop", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(FONT)));
    const { root } = await draw();
    expect(vars["--base"]).toBeTruthy();
    expect(root.props.style?.background).toBe(vars["--base"]);
    expect(root.props.style?.color).toBe(vars["--text"]);
    const styles = flatten(root).map((e) => e.props.style ?? {});
    expect(styles.some((s) => s.color === vars["--accent-2"])).toBe(true);
    expect(styles.some((s) => s.background === vars["--accent"])).toBe(true);
  });

  it("places the supplied logo file, untouched, as the card's only image", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(FONT)));
    const { root } = await draw();
    const images = flatten(root).filter((e) => e.type === "img");
    expect(images).toHaveLength(1);
    const logo = fs.readFileSync(path.join(process.cwd(), "public", "samuh-logo-light.png"));
    expect(images[0].props.src).toBe(`data:image/png;base64,${logo.toString("base64")}`);
    expect(images[0].props.alt).toBe("");
  });

  it("says the tagline and credits Sapien Labs as a partner, and nothing else", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(FONT)));
    const { root } = await draw();
    expect(words(root)).toEqual([TAGLINE, "In partnership with Sapien Labs"]);
  });
});
