import { describe, expect, it } from "vitest";
import {
  ALIGNS,
  BUTTONS,
  COMPS,
  DEFAULT_LAYOUT,
  DIVIDERS,
  FEEDBACK,
  HEADS,
  LOCKED_HASH,
  NAVS,
  NUMBERS,
  OFF,
  PAGES,
  PRESETS,
  SECTIONS,
  SPACINGS,
  VIEWS,
  WIDTHS,
  layoutHash,
  layoutName,
  layoutVars,
  lockedCombo,
  parseLayoutHash,
  sameLayout,
  type Layout,
} from "@/lib/layout";
import { BACKGROUNDS, comboHash, parseComboHash, type BackdropId } from "@/lib/tokens";

const FRAME = { ALIGNS, WIDTHS, SPACINGS, NAVS, DIVIDERS, NUMBERS, HEADS, BUTTONS, COMPS, VIEWS };
const frameIds = Object.values(FRAME).flatMap((list) => list.map((o) => o.id as string));
const variantIds = SECTIONS.flatMap((s) => s.variants.map((v) => v.id));
const offIds = SECTIONS.map((s) => `${s.id}-${OFF}`);
const pageTokens = PAGES.map((p) => `page-${p.id}`);
const bgIds = BACKGROUNDS.map((b) => b.id as string);

describe("the locked style", () => {
  it("is a combo hash whose every part is read, and which writes back the same", () => {
    expect(comboHash(parseComboHash(LOCKED_HASH))).toBe(LOCKED_HASH);
  });

  it("is Magenta leading, Steel second, Marcellus, heavy lines at ×1.25, unblur in, glow on hover", () => {
    const c = parseComboHash(LOCKED_HASH);
    expect([c.accent.name, c.accent2.name, c.type.displayName, c.weight.id, c.scale.factor, c.entrance.id, c.hover.id]).toEqual(["Magenta", "Steel", "Marcellus", "heavy", 1.25, "unblur", "glow"]);
  });

  it("lockedCombo changes the background and nothing else", () => {
    for (const bg of BACKGROUNDS) {
      const c = lockedCombo(bg.id);
      expect(c.bg).toBe(bg);
      expect({ ...c, bg: null }).toEqual({ ...parseComboHash(LOCKED_HASH), bg: null });
    }
  });

  it("lockedCombo keeps the locked background for one it does not know", () => {
    expect(lockedCombo("nowhere" as BackdropId)).toEqual(parseComboHash(LOCKED_HASH));
  });
});

describe("the frame options", () => {
  it.each(Object.entries(FRAME))("%s: each has a name, and an id of its own", (_axis, list) => {
    expect(list.length).toBeGreaterThan(1);
    for (const o of list) expect(o.name).not.toBe("");
  });

  it("no id is used twice across the frame, the sections, the pages and the backgrounds, so a hash reads in any order", () => {
    const all = [...frameIds, ...variantIds, ...offIds, ...pageTokens, ...bgIds];
    expect(all.filter((id, i) => all.indexOf(id) !== i)).toEqual([]);
    for (const id of all) expect(id).toMatch(/^[a-z0-9-]+$/);
  });

  it("widths and preview sizes are in px, spacings scale around 1", () => {
    for (const w of [...WIDTHS, ...VIEWS]) expect(w.px).toBeGreaterThan(0);
    expect(WIDTHS.map((w) => w.px)).toEqual([...WIDTHS.map((w) => w.px)].sort((a, b) => a - b));
    expect(SPACINGS.map((s) => s.scale)).toEqual([...SPACINGS.map((s) => s.scale)].sort((a, b) => a - b));
    expect(SPACINGS.find((s) => s.id === "space-regular")?.scale).toBe(1);
  });
});

describe("PAGES", () => {
  it("each have an id of their own, a name and a note", () => {
    expect(new Set(PAGES.map((p) => p.id)).size).toBe(PAGES.length);
    for (const p of PAGES) {
      expect(p.name).not.toBe("");
      expect(p.note).not.toBe("");
    }
  });

  it("start with the home, and keep the way in out of the nav", () => {
    expect(PAGES[0].id).toBe("home");
    expect(PAGES.find((p) => p.id === "start")?.nav).toBe(false);
  });
});

describe("SECTIONS", () => {
  it("each have an id of their own, a title, an intent and at least one variant", () => {
    expect(new Set(SECTIONS.map((s) => s.id)).size).toBe(SECTIONS.length);
    for (const s of SECTIONS) {
      expect(s.title, s.id).not.toBe("");
      expect(s.intent, s.id).not.toBe("");
      expect(s.variants.length, s.id).toBeGreaterThan(0);
    }
  });

  it("prefix every variant id with its section's id, and name every variant", () => {
    for (const s of SECTIONS) {
      for (const v of s.variants) {
        expect(v.id.startsWith(`${s.id}-`), v.id).toBe(true);
        expect(v.id, v.id).not.toBe(`${s.id}-${OFF}`);
        expect(v.name, v.id).not.toBe("");
      }
    }
  });

  it("no section's id is the start of another's, so a variant belongs to one section", () => {
    for (const a of SECTIONS) for (const b of SECTIONS) if (a !== b) expect(b.id.startsWith(`${a.id}-`), `${a.id} and ${b.id}`).toBe(false);
  });
});

describe("parseLayoutHash", () => {
  it("gives the defaults for an empty hash: desktop, the home, each section's first variant", () => {
    const l = parseLayoutHash("");
    expect(l).toEqual(parseLayoutHash("#"));
    expect(l).toMatchObject({ bg: "void", view: "desktop", page: "home" });
    expect([l.align, l.width, l.spacing, l.nav, l.divider, l.numbers, l.heads, l.buttons, l.comp]).toEqual([ALIGNS[0], WIDTHS[1], SPACINGS[1], NAVS[0], DIVIDERS[0], NUMBERS[0], HEADS[0], BUTTONS[0], COMPS[0]]);
    for (const s of SECTIONS) expect(l.sections[s.id]).toBe(s.variants[0].id);
    expect(Object.keys(l.sections).sort()).toEqual(SECTIONS.map((s) => s.id).sort());
  });

  it("reads every option on every frame axis", () => {
    for (const o of ALIGNS) expect(parseLayoutHash(`#${o.id}`).align).toBe(o);
    for (const o of WIDTHS) expect(parseLayoutHash(`#${o.id}`).width).toBe(o);
    for (const o of SPACINGS) expect(parseLayoutHash(`#${o.id}`).spacing).toBe(o);
    for (const o of NAVS) expect(parseLayoutHash(`#${o.id}`).nav).toBe(o);
    for (const o of DIVIDERS) expect(parseLayoutHash(`#${o.id}`).divider).toBe(o);
    for (const o of NUMBERS) expect(parseLayoutHash(`#${o.id}`).numbers).toBe(o);
    for (const o of HEADS) expect(parseLayoutHash(`#${o.id}`).heads).toBe(o);
    for (const o of BUTTONS) expect(parseLayoutHash(`#${o.id}`).buttons).toBe(o);
    for (const o of COMPS) expect(parseLayoutHash(`#${o.id}`).comp).toBe(o);
    for (const o of VIEWS) expect(parseLayoutHash(`#${o.id}`).view).toBe(o.id);
    for (const b of BACKGROUNDS) expect(parseLayoutHash(`#${b.id}`).bg).toBe(b.id);
    for (const p of PAGES) expect(parseLayoutHash(`#page-${p.id}`).page).toBe(p.id);
  });

  it("reads every variant of every section, and off", () => {
    for (const s of SECTIONS) {
      for (const v of s.variants) expect(parseLayoutHash(`#${v.id}`).sections[s.id]).toBe(v.id);
      expect(parseLayoutHash(`#${s.id}-${OFF}`).sections[s.id]).toBe(`${s.id}-${OFF}`);
    }
  });

  it("ignores a variant, a page or anything else it does not know", () => {
    const first = SECTIONS[0];
    expect(parseLayoutHash(`#${first.id}-nonsense.page-nowhere.nonsense..page-`)).toEqual(parseLayoutHash(""));
  });

  it("reads the parts in any order", () => {
    const parts = PRESETS[2].hash.slice(1).split(".");
    expect(parseLayoutHash(`#${[...parts].reverse().join(".")}`)).toEqual(parseLayoutHash(PRESETS[2].hash));
  });
});

describe("layoutHash", () => {
  const custom = (): Layout => ({
    ...parseLayoutHash(""),
    bg: BACKGROUNDS[BACKGROUNDS.length - 1].id,
    align: ALIGNS[1],
    width: WIDTHS[2],
    spacing: SPACINGS[0],
    nav: NAVS[NAVS.length - 1],
    divider: DIVIDERS[2],
    numbers: NUMBERS[1],
    comp: COMPS[1],
    sections: Object.fromEntries(SECTIONS.map((s, i) => [s.id, i % 3 === 0 ? `${s.id}-${OFF}` : s.variants[s.variants.length - 1].id])) as Layout["sections"],
  });

  it("starts with the background and the frame, then every section in order", () => {
    const l = custom();
    const parts = layoutHash(l).slice(1).split(".");
    expect(layoutHash(l).startsWith("#")).toBe(true);
    expect(parts.slice(0, 8)).toEqual([l.bg, l.comp.id, l.align.id, l.width.id, l.spacing.id, l.nav.id, l.divider.id, l.numbers.id]);
    expect(parts.slice(8)).toEqual(SECTIONS.map((s) => l.sections[s.id]));
  });

  it("carries the heads and the buttons only when they are not the default", () => {
    const l = custom();
    const withBoth = layoutHash({ ...l, heads: HEADS[1], buttons: BUTTONS[2] }).slice(1).split(".");
    expect(withBoth.slice(8, 10)).toEqual([HEADS[1].id, BUTTONS[2].id]);
    expect(layoutHash(l)).not.toContain(HEADS[0].id);
    expect(layoutHash(l)).not.toContain(BUTTONS[0].id);
  });

  it("carries the preview size only when it is not desktop, and the page only when it is not the home", () => {
    const l = custom();
    expect(layoutHash(l)).not.toMatch(/desktop|page-/);
    expect(layoutHash({ ...l, view: "phone" }).endsWith(".phone")).toBe(true);
    expect(layoutHash({ ...l, page: "about" }).endsWith(".page-about")).toBe(true);
    expect(layoutHash({ ...l, view: "tablet", page: "contact" }).endsWith(".tablet.page-contact")).toBe(true);
  });

  it("reads back to the layout it was written from", () => {
    for (const l of [parseLayoutHash(""), custom(), { ...custom(), heads: HEADS[1], buttons: BUTTONS[1], view: "phone" as const, page: "insights" as const }]) {
      expect(parseLayoutHash(layoutHash(l))).toEqual(l);
    }
  });
});

describe("PRESETS", () => {
  it("are A, B and C, each with a name, a note and a hash", () => {
    expect(PRESETS.map((p) => p.letter)).toEqual(["A", "B", "C"]);
    expect(new Set(PRESETS.map((p) => p.id)).size).toBe(PRESETS.length);
    expect(new Set(PRESETS.map((p) => p.name)).size).toBe(PRESETS.length);
    for (const p of PRESETS) expect(p.note).not.toBe("");
  });

  it("are told apart by their composition", () => {
    expect(PRESETS.map((p) => parseLayoutHash(p.hash).comp.name)).toEqual(PRESETS.map((p) => p.name));
    for (const a of PRESETS) for (const b of PRESETS) expect(sameLayout(parseLayoutHash(a.hash), parseLayoutHash(b.hash))).toBe(a === b);
  });

  it("the first is the default layout", () => {
    expect(DEFAULT_LAYOUT).toEqual(parseLayoutHash(PRESETS[0].hash));
  });
});

describe("sameLayout", () => {
  it("ignores the preview size and the page", () => {
    expect(sameLayout(DEFAULT_LAYOUT, { ...DEFAULT_LAYOUT, view: "phone", page: "about" })).toBe(true);
  });

  it("tells apart a change of background, of frame or of a section", () => {
    expect(sameLayout(DEFAULT_LAYOUT, { ...DEFAULT_LAYOUT, bg: "synapse" })).toBe(false);
    expect(sameLayout(DEFAULT_LAYOUT, { ...DEFAULT_LAYOUT, buttons: BUTTONS.find((b) => b !== DEFAULT_LAYOUT.buttons) ?? BUTTONS[0] })).toBe(false);
    const hero = SECTIONS[0];
    expect(sameLayout(DEFAULT_LAYOUT, { ...DEFAULT_LAYOUT, sections: { ...DEFAULT_LAYOUT.sections, [hero.id]: `${hero.id}-${OFF}` } })).toBe(false);
  });
});

describe("layoutName", () => {
  it("is the preset's name on the background's name", () => {
    for (const p of PRESETS) {
      const l = parseLayoutHash(p.hash);
      const bg = BACKGROUNDS.find((b) => b.id === l.bg);
      expect(layoutName(l)).toBe(`${p.name} on ${bg?.name}`);
    }
    expect(layoutName(DEFAULT_LAYOUT)).toBe("Editorial on Void");
  });

  it("keeps the preset's name on another background, and at another size or page", () => {
    expect(layoutName({ ...DEFAULT_LAYOUT, bg: "synapse", view: "phone", page: "about" })).toBe("Editorial on Synapse");
  });

  it("is Custom when it matches no preset", () => {
    const hero = SECTIONS[0];
    const l = { ...DEFAULT_LAYOUT, bg: "synapse" as const, sections: { ...DEFAULT_LAYOUT.sections, [hero.id]: `${hero.id}-${OFF}` } };
    expect(layoutName(l)).toBe("Custom on Synapse");
  });

  it("falls back to the id of a background it does not know", () => {
    expect(layoutName({ ...DEFAULT_LAYOUT, bg: "nowhere" as BackdropId })).toBe("Editorial on nowhere");
  });
});

describe("layoutVars", () => {
  it("writes the column width in px and the spacing scale", () => {
    for (const width of WIDTHS) for (const spacing of SPACINGS) {
      expect(layoutVars({ ...DEFAULT_LAYOUT, width, spacing })).toEqual({ "--width-px": `${width.px}px`, "--space": String(spacing.scale) });
    }
  });
});

describe("FEEDBACK", () => {
  it("each note has a date, a title and the client's words", () => {
    for (const f of FEEDBACK) {
      expect(f.date).not.toBe("");
      expect(f.title).not.toBe("");
      expect(f.quote).not.toBe("");
    }
  });
});
