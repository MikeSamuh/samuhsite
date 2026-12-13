import { describe, expect, it } from "vitest";
import { POSES } from "@/components/process-figure/figures";
import { MORPHS } from "@/components/process-figure/morphs";

const pairs = Object.keys(MORPHS);
const stages = Object.keys(POSES);

describe("MORPHS", () => {
  it("names each morph as one stage to another", () => {
    expect(pairs.length).toBeGreaterThan(0);
    for (const key of pairs) {
      const [from, to, ...rest] = key.split(">");
      expect(rest).toEqual([]);
      expect(stages).toContain(from);
      expect(stages).toContain(to);
      expect(from).not.toBe(to);
    }
  });

  it("can take the sprint from each stage to the next, in one direction or the other", () => {
    for (let i = 0; i < stages.length - 1; i++) {
      const forward = `${stages[i]}>${stages[i + 1]}`;
      const back = `${stages[i + 1]}>${stages[i]}`;
      expect(pairs.includes(forward) || pairs.includes(back)).toBe(true);
    }
  });

  it.each(pairs)("%s: every part is a ring of matched points, so the morph is a straight lerp", (key) => {
    const parts = MORPHS[key];
    expect(parts.length).toBeGreaterThan(0);
    for (const part of parts) {
      expect(typeof part.head).toBe("boolean");
      expect(part.from.length).toBeGreaterThan(0);
      expect(part.from.length % 2).toBe(0);
      expect(part.to).toHaveLength(part.from.length);
      for (const n of [...part.from, ...part.to]) expect(Number.isFinite(n)).toBe(true);
    }
  });

  it.each(pairs)("%s has a head to lead and a body to follow", (key) => {
    const parts = MORPHS[key];
    expect(parts.some((p) => p.head)).toBe(true);
    expect(parts.some((p) => !p.head)).toBe(true);
  });
});
