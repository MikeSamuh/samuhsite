import { describe, expect, it } from "vitest";
import {
  ACCENTS,
  ADMIN,
  APPROACHES,
  BACKGROUNDS,
  BODY_FONTS,
  CUSTOM_ID,
  DEFAULT_COMBO,
  ENTRANCES,
  FACES,
  FILLS,
  FONT_ROLES,
  HOVERS,
  LINE_SCALES,
  MHQ_BANDS,
  MHQ_SCALE,
  NO_ACCENT,
  PICKS,
  POINTERS,
  TYPE_PAIRS,
  WEIGHTS,
  adminVars,
  bodyName,
  comboHash,
  comboName,
  contrastRatio,
  cssVars,
  customAccent,
  luminance,
  mhqBand,
  parseComboHash,
  pickCombo,
  recommendedCombo,
  roleId,
  ruleWidths,
  sameCombo,
  type Combo,
} from "@/lib/tokens";

const HEX = /^#[0-9A-F]{6}$/i;
const FONT_VAR = /^var\(--f-[a-z-]+\)$/;
const vars = (c: Combo) => cssVars(c) as Record<string, string>;
const byId = <T extends { id: string }>(list: T[], id: string): T => {
  const found = list.find((x) => x.id === id);
  if (!found) throw new Error(`no ${id}`);
  return found;
};

/** every id a combo hash may carry, by axis */
const AXES: Record<string, string[]> = {
  backgrounds: BACKGROUNDS.map((x) => x.id),
  accents: ACCENTS.map((x) => x.id),
  type: TYPE_PAIRS.map((x) => x.id),
  body: BODY_FONTS.map((x) => x.id),
  roles: FONT_ROLES.flatMap(({ role }) => FACES.map((f) => roleId(role, f))),
  weights: WEIGHTS.map((x) => x.id),
  scales: LINE_SCALES.map((x) => x.id),
  approaches: APPROACHES.map((x) => x.id),
  fills: FILLS.map((x) => x.id),
  pointers: POINTERS.map((x) => x.id),
  entrances: ENTRANCES.map((x) => x.id),
  hovers: HOVERS.map((x) => x.id),
  none: [NO_ACCENT],
};

describe("the axes", () => {
  it("give every choice an id that is unique across all of them, so a hash reads in any order", () => {
    const all = Object.values(AXES).flat();
    const repeated = all.filter((id, i) => all.indexOf(id) !== i);
    expect(repeated).toEqual([]);
  });

  it("keep every id free of the dot a hash is split on", () => {
    for (const id of Object.values(AXES).flat()) expect(id).toMatch(/^[a-z0-9-]+$/);
  });

  it.each(Object.entries({ BACKGROUNDS, ACCENTS, TYPE_PAIRS, BODY_FONTS, WEIGHTS, POINTERS, FILLS, APPROACHES, ENTRANCES, HOVERS }))("%s: every entry has a name and a note", (_axis, list) => {
    expect(list.length).toBeGreaterThan(0);
    for (const entry of list as { id: string; name: string; note?: string; motionNote?: string }[]) {
      expect(entry.name, entry.id).not.toBe("");
      expect(entry.note ?? entry.motionNote, entry.id).toBeTruthy();
    }
  });
});

describe("BACKGROUNDS", () => {
  it("each carry the keys a stage needs, the page colour and the text colours as #rrggbb", () => {
    for (const bg of BACKGROUNDS) {
      for (const key of ["base", "text", "muted"] as const) expect(bg[key], `${bg.id}.${key}`).toMatch(HEX);
      for (const key of ["surface", "surfaceAlt", "border"] as const) expect(bg[key], `${bg.id}.${key}`).toMatch(/^(#[0-9A-F]{6}|rgba\(.+\))$/i);
      for (const key of ["radius", "motionDur", "motionEase", "bet", "risk"] as const) expect(bg[key], `${bg.id}.${key}`).not.toBe("");
    }
  });

  it("are numbered from 1 in order", () => {
    expect(BACKGROUNDS.map((b) => b.n)).toEqual(BACKGROUNDS.map((_, i) => i + 1));
  });

  it("keep their text, and their muted text, readable on the stage and on its solid surfaces: 4.5 to 1 or better", () => {
    for (const bg of BACKGROUNDS) {
      // a see-through surface has no colour of its own to measure against
      for (const under of [bg.base, bg.surface, bg.surfaceAlt].filter((c) => HEX.test(c))) {
        expect(contrastRatio(bg.text, under), bg.id).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(bg.muted, under), bg.id).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});

describe("ACCENTS", () => {
  it("are four families of three hues, twelve in all", () => {
    const families = new Map<string, number>();
    for (const a of ACCENTS) families.set(a.family, (families.get(a.family) ?? 0) + 1);
    expect(Object.fromEntries(families)).toEqual({ pink: 3, cyan: 3, violet: 3, yellow: 3 });
  });

  it("each carry a hex and the text colour that sits on it, and an id that starts with its family", () => {
    for (const a of ACCENTS) {
      expect(a.hex, a.id).toMatch(HEX);
      expect(a.on, a.id).toMatch(HEX);
      expect(a.id.startsWith(`${a.family}-`), a.id).toBe(true);
    }
  });

  it("every hue clears 4.5 to 1 against the darkest stage, so all twelve are safe for text", () => {
    const darkest = [...BACKGROUNDS].sort((a, b) => luminance(a.base) - luminance(b.base))[0];
    for (const a of ACCENTS) expect(contrastRatio(a.hex, darkest.base), a.id).toBeGreaterThanOrEqual(4.5);
  });

  it("every hue carries text that reads on it: 4.5 to 1 or better", () => {
    for (const a of ACCENTS) expect(contrastRatio(a.hex, a.on), a.id).toBeGreaterThanOrEqual(4.5);
  });
});

describe("luminance and contrastRatio", () => {
  it("run from black at 0 to white at 1", () => {
    expect(luminance("#000000")).toBe(0);
    expect(luminance("#FFFFFF")).toBeCloseTo(1, 10);
    expect(luminance("#ffffff")).toBe(luminance("#FFFFFF"));
  });

  it("weigh green over red over blue", () => {
    expect(luminance("#00FF00")).toBeCloseTo(0.7152, 10);
    expect(luminance("#FF0000")).toBeCloseTo(0.2126, 10);
    expect(luminance("#0000FF")).toBeCloseTo(0.0722, 10);
  });

  it("give 21 for black on white, 1 for a colour on itself, and the same either way round", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 10);
    expect(contrastRatio("#D946A0", "#D946A0")).toBe(1);
    expect(contrastRatio("#D946A0", "#0A0A0A")).toBe(contrastRatio("#0A0A0A", "#D946A0"));
  });
});

describe("customAccent", () => {
  it("becomes an accent whose id carries the hex, lowercase, and whose hex is uppercase", () => {
    for (const given of ["#FC0097", "fc0097", "#fc0097"]) {
      const a = customAccent(given);
      expect(a).toMatchObject({ id: "custom-fc0097", hex: "#FC0097", name: "Custom" });
      expect(a.note).not.toBe("");
    }
  });

  it("has an id the hash reader recognises", () => {
    expect(CUSTOM_ID.exec(customAccent("#FC0097").id)?.[1]).toBe("fc0097");
    expect(CUSTOM_ID.test("custom-FC0097")).toBe(true);
    expect(CUSTOM_ID.test("custom-fc009")).toBe(false);
    expect(CUSTOM_ID.test("custom-fc00977")).toBe(false);
    expect(CUSTOM_ID.test("custom-gggggg")).toBe(false);
  });

  it("takes whichever text colour, dark or light, contrasts more", () => {
    const light = customAccent("#FFFFFF");
    const dark = customAccent("#000000");
    expect(light.on).not.toBe(dark.on);
    expect(luminance(light.on)).toBeLessThan(luminance(dark.on));
    for (const hex of ["#FC0097", "#123456", "#808080", "#F5D547"]) {
      const a = customAccent(hex);
      const other = a.on === light.on ? dark.on : light.on;
      expect(contrastRatio(a.hex, a.on)).toBeGreaterThanOrEqual(contrastRatio(a.hex, other));
    }
  });

  it.each([
    ["#FF0000", "pink"], // hue 0
    ["#FF8000", "yellow"], // hue 30
    ["#FFFF00", "yellow"], // hue 60
    ["#00FF00", "cyan"], // hue 120
    ["#00FFFF", "cyan"], // hue 180
    ["#0000FF", "violet"], // hue 240
    ["#FF00FF", "pink"], // hue 300
    ["#FF0080", "pink"], // hue 330
    ["#808080", "pink"], // no hue: reads as 0
  ])("files %s under %s by its hue", (hex, family) => {
    expect(customAccent(hex).family).toBe(family);
  });

  it("files every named accent under the family it is listed in", () => {
    for (const a of ACCENTS) expect(customAccent(a.hex).family, a.id).toBe(a.family);
  });
});

describe("the MHQ scale", () => {
  it("is six bands, top first, each starting where the one under it ends, covering the whole scale", () => {
    expect(MHQ_BANDS).toHaveLength(6);
    expect(MHQ_BANDS[0].max).toBe(MHQ_SCALE.max);
    expect(MHQ_BANDS[MHQ_BANDS.length - 1].min).toBe(MHQ_SCALE.min);
    MHQ_BANDS.forEach((band, i) => {
      expect(band.min).toBeLessThan(band.max);
      if (i > 0) expect(band.max).toBe(MHQ_BANDS[i - 1].min);
      expect(band.hex).toMatch(HEX);
      expect(band.name).not.toBe("");
    });
    expect(new Set(MHQ_BANDS.map((b) => b.id)).size).toBe(MHQ_BANDS.length);
  });

  it("puts a score in the band it reaches: 100 is Succeeding and 150 is Thriving", () => {
    expect(mhqBand(150).name).toBe("Thriving");
    expect(mhqBand(100).name).toBe("Succeeding");
    for (const band of MHQ_BANDS) {
      expect(mhqBand(band.min)).toBe(band);
      expect(mhqBand((band.min + band.max) / 2)).toBe(band);
    }
    for (const [i, band] of MHQ_BANDS.entries()) {
      if (i > 0) expect(mhqBand(band.max - 0.1)).toBe(band);
    }
  });

  it("keeps a score off either end of the scale in the end band", () => {
    expect(mhqBand(MHQ_SCALE.max)).toBe(MHQ_BANDS[0]);
    expect(mhqBand(MHQ_SCALE.max + 50)).toBe(MHQ_BANDS[0]);
    expect(mhqBand(MHQ_SCALE.min - 50)).toBe(MHQ_BANDS[MHQ_BANDS.length - 1]);
  });
});

describe("type", () => {
  it("every face is loaded once, under a font variable", () => {
    expect(new Set(FACES.map((f) => f.slug)).size).toBe(FACES.length);
    expect(new Set(FACES.map((f) => f.var)).size).toBe(FACES.length);
    for (const f of FACES) expect(f.var, f.slug).toMatch(FONT_VAR);
  });

  it("every pairing and every paragraph font uses a face that is loaded", () => {
    const loaded = FACES.map((f) => f.var);
    for (const pair of TYPE_PAIRS) {
      expect(loaded, pair.id).toContain(pair.displayVar);
      expect(loaded, pair.id).toContain(pair.bodyVar);
    }
    for (const font of BODY_FONTS) expect(loaded, font.id).toContain(font.var);
  });

  it("every pairing names its faces and sets its heading: weight, tracking, leading", () => {
    for (const pair of TYPE_PAIRS) {
      expect(pair.displayName, pair.id).not.toBe("");
      expect(pair.bodyName, pair.id).toBe(FACES.find((f) => f.var === pair.bodyVar)?.name);
      expect(["expressive", "refined", "formal", "classy"], pair.id).toContain(pair.group);
      expect(pair.displayWeight, pair.id).toBeGreaterThanOrEqual(100);
      expect(pair.displayWeight, pair.id).toBeLessThanOrEqual(900);
      expect(pair.displayTracking, pair.id).toMatch(/^-?[\d.]+(em)?$/);
      expect(Number(pair.displayLeading), pair.id).toBeGreaterThan(0);
    }
  });

  it("every paragraph font is named as its face is", () => {
    for (const font of BODY_FONTS) expect(font.name, font.id).toBe(FACES.find((f) => f.var === font.var)?.name);
  });

  it("names a role's choice by the role and the face", () => {
    expect(roleId("eyebrow", FACES[0])).toBe(`eyebrow-${FACES[0].slug}`);
    expect(FONT_ROLES.map((r) => r.role)).toEqual(["eyebrow", "caption", "ui"]);
  });
});

describe("lines", () => {
  it("every weight has a hairline no heavier than its heavy stroke, in px", () => {
    for (const w of WEIGHTS) {
      expect(w.thin).toMatch(/^\d+px$/);
      expect(w.fat).toMatch(/^\d+px$/);
      expect(parseFloat(w.thin)).toBeLessThan(parseFloat(w.fat));
    }
  });

  it("the scales run from half to double in quarter steps, each named by its percentage", () => {
    expect(LINE_SCALES.map((s) => s.factor)).toEqual([0.5, 0.75, 1, 1.25, 1.5, 1.75, 2]);
    for (const s of LINE_SCALES) {
      expect(s.id).toBe(`scale-${s.factor * 100}`);
      expect(s.name).toBe(`×${s.factor}`);
    }
  });

  it("ruleWidths scales both widths and keeps the gap between them", () => {
    const heavy = byId(WEIGHTS, "heavy");
    expect(ruleWidths({ weight: heavy, scale: byId(LINE_SCALES, "scale-100") })).toEqual({ thin: heavy.thin, fat: heavy.fat });
    expect(ruleWidths({ weight: heavy, scale: byId(LINE_SCALES, "scale-125") })).toEqual({ thin: "1.25px", fat: "6.25px" });
    expect(ruleWidths({ weight: byId(WEIGHTS, "fine"), scale: byId(LINE_SCALES, "scale-50") })).toEqual({ thin: "0.5px", fat: "1px" });
  });

  it("marker at double is 16px", () => {
    expect(ruleWidths({ weight: byId(WEIGHTS, "marker"), scale: byId(LINE_SCALES, "scale-200") }).fat).toBe("16px");
  });
});

describe("DEFAULT_COMBO", () => {
  it("is the first entry on each axis, except the weight, which is Balanced at ×1", () => {
    expect(DEFAULT_COMBO.bg).toBe(BACKGROUNDS[0]);
    expect(DEFAULT_COMBO.accent).toBe(ACCENTS[0]);
    expect(DEFAULT_COMBO.type).toBe(TYPE_PAIRS[0]);
    expect(DEFAULT_COMBO.fill).toBe(FILLS[0]);
    expect(DEFAULT_COMBO.pointer).toBe(POINTERS[0]);
    expect(DEFAULT_COMBO.approach).toBe(APPROACHES[0]);
    expect(DEFAULT_COMBO.entrance).toBe(ENTRANCES[0]);
    expect(DEFAULT_COMBO.hover).toBe(HOVERS[0]);
    expect(DEFAULT_COMBO.weight.id).toBe("balanced");
    expect(DEFAULT_COMBO.scale.factor).toBe(1);
  });

  it("pairs the first accent with the first of another family, and sets nothing optional", () => {
    expect(DEFAULT_COMBO.accent2).toBe(ACCENTS.find((a) => a.family !== ACCENTS[0].family));
    expect(DEFAULT_COMBO).toMatchObject({ accent3: null, accent4: null, body: null, eyebrow: null, caption: null, ui: null });
  });
});

describe("comboHash", () => {
  const parts = (c: Combo) => comboHash(c).slice(1).split(".");

  it("is #approach.background.accent1.accent2.type.weight.scale.entrance.hover for a plain combo", () => {
    const c = DEFAULT_COMBO;
    expect(comboHash(c).startsWith("#")).toBe(true);
    expect(parts(c)).toEqual([c.approach.id, c.bg.id, c.accent.id, c.accent2.id, c.type.id, c.weight.id, c.scale.id, c.entrance.id, c.hover.id]);
  });

  it("adds accent 3 after accent 2 when it is set", () => {
    const c = { ...DEFAULT_COMBO, accent3: byId(ACCENTS, "yellow-amber") };
    expect(parts(c).slice(2, 5)).toEqual([c.accent.id, c.accent2.id, "yellow-amber"]);
  });

  it("holds slot 3 open with none when only accent 4 is set", () => {
    const c = { ...DEFAULT_COMBO, accent4: byId(ACCENTS, "yellow-amber") };
    expect(parts(c).slice(2, 6)).toEqual([c.accent.id, c.accent2.id, NO_ACCENT, "yellow-amber"]);
    const both = { ...c, accent3: byId(ACCENTS, "violet-lilac") };
    expect(parts(both).slice(2, 6)).toEqual([c.accent.id, c.accent2.id, "violet-lilac", "yellow-amber"]);
  });

  it("adds the gradient before the type, and the paragraph font and the roles after it", () => {
    const c: Combo = { ...DEFAULT_COMBO, fill: byId(FILLS, "gradient"), body: BODY_FONTS[1], eyebrow: FACES[2], caption: FACES[3], ui: FACES[4] };
    expect(parts(c).slice(4, 10)).toEqual(["gradient", c.type.id, BODY_FONTS[1].id, `eyebrow-${FACES[2].slug}`, `caption-${FACES[3].slug}`, `ui-${FACES[4].slug}`]);
  });

  it("adds the pointer at the end when it is not the default", () => {
    const c = { ...DEFAULT_COMBO, pointer: byId(POINTERS, "gather") };
    expect(parts(c).at(-1)).toBe("gather");
    expect(parts(DEFAULT_COMBO)).not.toContain(DEFAULT_COMBO.pointer.id);
  });
});

describe("parseComboHash", () => {
  it("gives the default for an empty hash, with or without the #", () => {
    expect(parseComboHash("")).toEqual(DEFAULT_COMBO);
    expect(parseComboHash("#")).toEqual(DEFAULT_COMBO);
  });

  it("ignores what it does not recognise", () => {
    expect(parseComboHash("#nonsense.eyebrow-nonsense.custom-xyz.scale-999..")).toEqual(DEFAULT_COMBO);
  });

  it("reads every id on every axis", () => {
    for (const bg of BACKGROUNDS) expect(parseComboHash(`#${bg.id}`).bg).toBe(bg);
    for (const a of ACCENTS) expect(parseComboHash(`#${a.id}`).accent).toBe(a);
    for (const t of TYPE_PAIRS) expect(parseComboHash(`#${t.id}`).type).toBe(t);
    for (const b of BODY_FONTS) expect(parseComboHash(`#${b.id}`).body).toBe(b);
    for (const w of WEIGHTS) expect(parseComboHash(`#${w.id}`).weight).toBe(w);
    for (const s of LINE_SCALES) expect(parseComboHash(`#${s.id}`).scale).toBe(s);
    for (const a of APPROACHES) expect(parseComboHash(`#${a.id}`).approach).toBe(a);
    for (const f of FILLS) expect(parseComboHash(`#${f.id}`).fill).toBe(f);
    for (const p of POINTERS) expect(parseComboHash(`#${p.id}`).pointer).toBe(p);
    for (const e of ENTRANCES) expect(parseComboHash(`#${e.id}`).entrance).toBe(e);
    for (const h of HOVERS) expect(parseComboHash(`#${h.id}`).hover).toBe(h);
    for (const { role } of FONT_ROLES) for (const f of FACES) expect(parseComboHash(`#${roleId(role, f)}`)[role]).toBe(f);
  });

  it("takes the accents in the order given: loud, quiet, data, wash", () => {
    const c = parseComboHash("#cyan-teal.pink-magenta.yellow-amber.violet-lilac");
    expect([c.accent.id, c.accent2.id, c.accent3?.id, c.accent4?.id]).toEqual(["cyan-teal", "pink-magenta", "yellow-amber", "violet-lilac"]);
  });

  it("keeps the default second accent when only one is given", () => {
    const c = parseComboHash("#cyan-teal");
    expect(c.accent.id).toBe("cyan-teal");
    expect(c.accent2).toBe(DEFAULT_COMBO.accent2);
    expect(c.accent3).toBeNull();
  });

  it("reads none as an empty slot", () => {
    const c = parseComboHash("#pink-samuh.cyan-samuh.none.yellow-amber");
    expect(c.accent3).toBeNull();
    expect(c.accent4?.id).toBe("yellow-amber");
  });

  it("reads a colour off the wheel as a custom accent", () => {
    const c = parseComboHash("#custom-fc0097.custom-0CC0DF");
    expect(c.accent).toEqual(customAccent("fc0097"));
    expect(c.accent2).toEqual(customAccent("0CC0DF"));
  });

  it("reads the rest in any order", () => {
    const hash = "#formal.synapse.cyan-teal.pink-magenta.gradient.tenor.body-manrope.eyebrow-overlock.caption-gilda.ui-inter.heavy.scale-125.unblur.glow.gather";
    const [approach, bg, a1, a2, ...rest] = hash.slice(1).split(".");
    const shuffled = `#${[...rest].reverse().join(".")}.${a1}.${bg}.${a2}.${approach}`;
    expect(parseComboHash(shuffled)).toEqual(parseComboHash(hash));
    expect(comboHash(parseComboHash(shuffled))).toBe(hash);
  });

  it.each([
    ["ascent", "bg", "slate"],
    ["orbit", "bg", "synapse"],
    ["instrument", "type", "unbounded"],
    ["pink-hot", "accent", "pink-samuh"],
    ["blue-sky", "accent", "cyan-samuh"],
    ["blue-electric", "accent", "violet-peri"],
    ["blue-peri", "accent", "violet-peri"],
    ["bilbo", "type", "elite"],
    ["sugiyama", "type", "elite"],
  ] as const)("still reads the retired id %s, as the %s %s", (old, axis, now) => {
    expect(parseComboHash(`#${old}`)[axis].id).toBe(now);
  });

  it("round-trips every combination it can write", () => {
    const hashes = [
      comboHash(DEFAULT_COMBO),
      "#minimal.chalk.custom-123abc.yellow-acid.none.pink-rose.gradient.playfair.body-garamond.ui-syne.marker.scale-200.wipe.quiet.no-pointer",
      "#formal.aurora.violet-ultra.cyan-steel.yellow-butter.bodoni.caption-plex-mono.fine.scale-50.still.scale",
    ];
    for (const hash of hashes) {
      expect(comboHash(parseComboHash(hash))).toBe(hash);
      expect(parseComboHash(comboHash(parseComboHash(hash)))).toEqual(parseComboHash(hash));
    }
  });
});

describe("PICKS", () => {
  it("each have an id of their own, a date line, a title and a hash", () => {
    expect(new Set(PICKS.map((p) => p.id)).size).toBe(PICKS.length);
    for (const p of PICKS) {
      expect(["picks", "feedback"]).toContain(p.section);
      expect(p.kicker).not.toBe("");
      expect(p.title).not.toBe("");
      expect(p.hash).toMatch(/^#[a-z0-9.-]+$/);
    }
  });

  it("each carry a hash whose every part is still read", () => {
    const known = new Set(Object.values(AXES).flat());
    for (const p of PICKS) {
      const combo = pickCombo(p);
      expect(combo).toEqual(parseComboHash(p.hash));
      // every part is an id in use today, or a retired one that maps to one
      for (const part of p.hash.slice(1).split(".")) {
        const alone = comboHash(parseComboHash(`#${part}`));
        expect(known.has(part) || alone !== comboHash(DEFAULT_COMBO), `${p.id}: ${part}`).toBe(true);
      }
    }
  });

  it("the first is the recommendation: Aurora, the deck pink with Periwinkle, Syne, Unblur, Glow", () => {
    const c = recommendedCombo();
    expect(c).toEqual(pickCombo(PICKS[0]));
    expect([c.bg.name, c.accent.id, c.accent2.name, c.type.displayName, c.entrance.name, c.hover.name]).toEqual(["Aurora", "pink-samuh", "Periwinkle", "Syne", "Unblur", "Glow"]);
    expect(c.weight).toBe(DEFAULT_COMBO.weight);
  });
});

describe("names", () => {
  it("comboName is the background's word and the first accent's name", () => {
    expect(comboName(DEFAULT_COMBO)).toBe("Midnight Samuh");
    expect(comboName(parseComboHash("#synapse.pink-magenta"))).toBe("Neural Magenta");
    const words = BACKGROUNDS.map((bg) => comboName({ ...DEFAULT_COMBO, bg }).replace(` ${DEFAULT_COMBO.accent.name}`, ""));
    expect(new Set(words).size).toBe(BACKGROUNDS.length);
    for (const word of words) expect(word).toMatch(/^[A-Z][a-z]+$/);
  });

  it("comboName leads with the approach when it is not the default, without its number", () => {
    expect(comboName(parseComboHash("#minimal.synapse.pink-magenta"))).toBe("Minimal Neural Magenta");
    // the file's note gives "Formal Lava Amber"; the approach is named
    // "Formal Bold", so that is what leads
    expect(comboName(parseComboHash("#formal.aurora.yellow-amber"))).toBe("Formal Bold Lava Amber");
  });

  it("bodyName is the override, else the pairing's own", () => {
    expect(bodyName(DEFAULT_COMBO)).toBe(DEFAULT_COMBO.type.bodyName);
    expect(bodyName({ ...DEFAULT_COMBO, body: byId(BODY_FONTS, "body-manrope") })).toBe("Manrope");
  });

  it("sameCombo compares what the hash carries", () => {
    expect(sameCombo(DEFAULT_COMBO, { ...DEFAULT_COMBO })).toBe(true);
    expect(sameCombo(DEFAULT_COMBO, parseComboHash(comboHash(DEFAULT_COMBO)))).toBe(true);
    expect(sameCombo(DEFAULT_COMBO, { ...DEFAULT_COMBO, hover: HOVERS[1] })).toBe(false);
    expect(sameCombo(DEFAULT_COMBO, { ...DEFAULT_COMBO, accent3: ACCENTS[5] })).toBe(false);
  });
});

describe("cssVars", () => {
  it("writes the stage, the accents and the type as custom properties", () => {
    const c = DEFAULT_COMBO;
    expect(vars(c)).toMatchObject({
      "--base": c.bg.base,
      "--surface": c.bg.surface,
      "--surface-alt": c.bg.surfaceAlt,
      "--border": c.bg.border,
      "--text": c.bg.text,
      "--muted": c.bg.muted,
      "--radius": c.bg.radius,
      "--dur": c.bg.motionDur,
      "--ease": c.bg.motionEase,
      "--accent": c.accent.hex,
      "--on-accent": c.accent.on,
      "--accent-2": c.accent2.hex,
      "--on-accent-2": c.accent2.on,
      "--font-display": c.type.displayVar,
      "--font-body": c.type.bodyVar,
      "--display-weight": String(c.type.displayWeight),
      "--display-tracking": c.type.displayTracking,
      "--display-leading": c.type.displayLeading,
    });
  });

  it("names only custom properties, none empty", () => {
    for (const combo of [DEFAULT_COMBO, ...PICKS.map(pickCombo)]) {
      for (const [name, value] of Object.entries(vars(combo))) {
        expect(name).toMatch(/^--[a-z0-9-]+$/);
        expect(typeof value, name).toBe("string");
        expect(value, name).not.toBe("");
      }
    }
  });

  it("writes the rule widths after the scale", () => {
    const c = parseComboHash("#heavy.scale-125");
    expect(vars(c)).toMatchObject({ "--rule-thin": "1.25px", "--rule-fat": "6.25px" });
  });

  it("falls accent 3 back to accent 2 and accent 4 back to accent 1, with no wash", () => {
    const c = DEFAULT_COMBO;
    expect(vars(c)).toMatchObject({ "--accent-3": c.accent2.hex, "--on-accent-3": c.accent2.on, "--accent-4": c.accent.hex, "--wash-mix": "0%" });
    expect(vars(c)["--accent-grad"]).toBe(`linear-gradient(135deg, ${c.accent.hex}, ${c.accent2.hex})`);
  });

  it("uses accents 3 and 4 when they are set: a third stop in the gradient, a wash at 10%", () => {
    const amber = byId(ACCENTS, "yellow-amber");
    const lilac = byId(ACCENTS, "violet-lilac");
    const c = { ...DEFAULT_COMBO, accent3: amber, accent4: lilac };
    expect(vars(c)).toMatchObject({ "--accent-3": amber.hex, "--on-accent-3": amber.on, "--accent-4": lilac.hex, "--wash-mix": "10%" });
    expect(vars(c)["--accent-grad"]).toBe(`linear-gradient(135deg, ${c.accent.hex}, ${c.accent2.hex}, ${amber.hex})`);
  });

  it("keeps the yellow apart from the accents: Butter, whatever they are", () => {
    const butter = byId(ACCENTS, "yellow-butter").hex;
    expect(vars(DEFAULT_COMBO)["--accent-yellow"]).toBe(butter);
    expect(vars(parseComboHash("#violet-ultra.cyan-teal"))["--accent-yellow"]).toBe(butter);
  });

  it("sets eyebrows and captions in the mono face and the interface in the paragraph face, unless a role says otherwise", () => {
    const mono = FACES.find((f) => f.slug === "plex-mono")?.var;
    expect(vars(DEFAULT_COMBO)).toMatchObject({ "--font-mono": mono, "--font-eyebrow": mono, "--font-caption": mono, "--font-ui": DEFAULT_COMBO.type.bodyVar });
    const c = parseComboHash("#body-manrope.eyebrow-overlock.caption-gilda.ui-syne");
    expect(vars(c)).toMatchObject({
      "--font-body": c.body?.var,
      "--font-eyebrow": c.eyebrow?.var,
      "--font-caption": c.caption?.var,
      "--font-ui": c.ui?.var,
    });
    expect(vars(parseComboHash("#body-manrope"))["--font-ui"]).toBe(byId(BODY_FONTS, "body-manrope").var);
  });

  it("sets the heading upright unless the pairing is italic", () => {
    for (const type of TYPE_PAIRS) {
      expect(vars({ ...DEFAULT_COMBO, type })["--display-style"], type.id).toBe(type.displayStyle ?? "normal");
    }
  });

  it("carries the capacity to perform scale, one colour per band", () => {
    const v = vars(DEFAULT_COMBO);
    for (const band of MHQ_BANDS) expect(v[`--band-${band.id}`]).toBe(band.hex);
  });
});

describe("the admin panel", () => {
  it("keeps the site's locked pair of accents", () => {
    expect(ADMIN.accent).toBe(byId(ACCENTS, "pink-magenta").hex);
    expect(ADMIN.accent2).toBe(byId(ACCENTS, "cyan-steel").hex);
  });

  it("sits on a light surface with text that reads on it: 4.5 to 1 or better", () => {
    expect(luminance(ADMIN.base)).toBeGreaterThan(0.5);
    for (const under of [ADMIN.base, ADMIN.surface, ADMIN.surfaceAlt]) {
      expect(contrastRatio(ADMIN.text, under)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(ADMIN.muted, under)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("adminVars writes every value as an --adm- property, and the two fonts", () => {
    const v = adminVars() as Record<string, string>;
    expect(v).toMatchObject({
      "--adm-base": ADMIN.base,
      "--adm-surface": ADMIN.surface,
      "--adm-surface-alt": ADMIN.surfaceAlt,
      "--adm-border": ADMIN.border,
      "--adm-text": ADMIN.text,
      "--adm-muted": ADMIN.muted,
      "--adm-accent": ADMIN.accent,
      "--adm-on-accent": ADMIN.onAccent,
      "--adm-accent-2": ADMIN.accent2,
      "--adm-ok": ADMIN.ok,
      "--adm-warn": ADMIN.warn,
      "--adm-danger": ADMIN.danger,
      "--adm-radius": ADMIN.radius,
      "--adm-dur": ADMIN.dur,
      "--adm-ease": ADMIN.ease,
    });
    expect(Object.keys(v)).toHaveLength(Object.keys(ADMIN).length + 2);
    for (const name of Object.keys(v)) expect(name).toMatch(/^--adm-[a-z0-9-]+$/);
    const loaded = FACES.map((f) => f.var);
    expect(loaded).toContain(v["--adm-font"]);
    expect(loaded).toContain(v["--adm-mono"]);
  });
});
