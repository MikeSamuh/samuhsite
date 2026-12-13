import { describe, expect, it } from "vitest";
import { POSES, type PoseId } from "@/components/process-figure/figures";

const ids = Object.keys(POSES) as PoseId[];

describe("POSES", () => {
  it("has a rest pose for each of the four stages, in the sprint's order", () => {
    expect(ids).toEqual(["discover", "align", "cocreate", "ritualize"]);
  });

  it.each(ids)("%s is drawn as closed paths", (id) => {
    expect(POSES[id].length).toBeGreaterThan(0);
    for (const d of POSES[id]) {
      expect(d.startsWith("M")).toBe(true);
      expect(d.trimEnd().endsWith("Z")).toBe(true);
    }
  });

  it.each(ids)("%s stays inside its 512 by 512 frame", (id) => {
    for (const d of POSES[id]) {
      const numbers = (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
      expect(numbers.length).toBeGreaterThan(0);
      expect(numbers.length % 2).toBe(0);
      expect(Math.min(...numbers)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...numbers)).toBeLessThanOrEqual(512);
    }
  });

  it("draws four different figures", () => {
    expect(new Set(ids.map((id) => POSES[id].join("|"))).size).toBe(ids.length);
  });
});
