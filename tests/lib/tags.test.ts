import { describe, expect, it, vi } from "vitest";

/** The IDs are read at import, where the tags run at call. */
async function tags(env: { vercel?: string; ga?: string; pixel?: string }) {
  for (const [name, value] of [["VERCEL_ENV", env.vercel], ["NEXT_PUBLIC_GA_ID", env.ga], ["NEXT_PUBLIC_META_PIXEL_ID", env.pixel]] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
  vi.resetModules();
  return import("@/lib/tags");
}

describe("where the tags run", () => {
  it("is the production deployment", async () => {
    const { gaId, metaPixelId } = await tags({ vercel: "production" });
    expect(gaId()).toBe("G-GTW2GRE9WY");
    expect(metaPixelId()).toBe("2982347428771375");
  });

  it.each(["preview", "development", undefined])("is not a %s deployment", async (vercel) => {
    const { gaId, metaPixelId } = await tags({ vercel, ga: "G-OVERRIDE1", pixel: "123" });
    expect(gaId()).toBeNull();
    expect(metaPixelId()).toBeNull();
  });

  it("is decided when asked, not when loaded", async () => {
    const { gaId, metaPixelId } = await tags({ vercel: "preview" });
    process.env.VERCEL_ENV = "production";
    expect(gaId()).not.toBeNull();
    expect(metaPixelId()).not.toBeNull();
  });
});

describe("the IDs", () => {
  it("take a measurement ID from NEXT_PUBLIC_GA_ID, trimmed", async () => {
    const { gaId } = await tags({ vercel: "production", ga: "  G-OVERRIDE1 " });
    expect(gaId()).toBe("G-OVERRIDE1");
  });

  it.each(["GTM-ABC123", "UA-1-1", "", "   "])("ignore NEXT_PUBLIC_GA_ID when it is %j, not a G- measurement ID", async (ga) => {
    const { gaId } = await tags({ vercel: "production", ga });
    expect(gaId()).toBe("G-GTW2GRE9WY");
  });

  it("take the pixel from NEXT_PUBLIC_META_PIXEL_ID, and the built-in one when it is empty", async () => {
    expect((await tags({ vercel: "production", pixel: "123456" })).metaPixelId()).toBe("123456");
    expect((await tags({ vercel: "production", pixel: "" })).metaPixelId()).toBe("2982347428771375");
  });
});
