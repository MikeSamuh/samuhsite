import { describe, expect, it } from "vitest";
import { BASELINE, BASELINE_AVERAGES, DEMO_CAP, FACTORS, GROUP_LABELS, LIFESTYLE_ANSWERS, LIFESTYLE_HINTS, MODEL_VERIFIED, OPTIMIZER_MOVES, TEAM_SIZE } from "@/components/teamq-teaser/model";

const ids = FACTORS.map((f) => f.id);
const lifestyle = FACTORS.filter((f) => f.group === "lifestyle");
const environment = FACTORS.filter((f) => f.group === "environment");

describe("FACTORS", () => {
  it("is eleven factors: nine of the team environment, then two of lifestyle", () => {
    expect(FACTORS).toHaveLength(11);
    expect(FACTORS.map((f) => f.group)).toEqual([...Array<string>(9).fill("environment"), ...Array<string>(2).fill("lifestyle")]);
    expect(environment).toHaveLength(9);
    expect(lifestyle).toHaveLength(2);
  });

  it("puts every factor on the 1 to 9 scale, in whole steps", () => {
    for (const f of FACTORS) {
      expect([f.min, f.max, f.step]).toEqual([1, 9, 1]);
    }
  });

  it("gives each factor its own id and its own label", () => {
    expect(new Set(ids).size).toBe(FACTORS.length);
    expect(new Set(FACTORS.map((f) => f.label)).size).toBe(FACTORS.length);
    for (const f of FACTORS) expect(f.label.trim()).not.toBe("");
  });

  it("has a heading for each group", () => {
    expect(Object.keys(GROUP_LABELS).sort()).toEqual(["environment", "lifestyle"]);
    for (const f of FACTORS) expect(GROUP_LABELS[f.group]).toBeTruthy();
  });
});

describe("the baseline", () => {
  it("has an average and a starting value for every factor, and for nothing else", () => {
    expect(Object.keys(BASELINE_AVERAGES).sort()).toEqual([...ids].sort());
    expect(Object.keys(BASELINE).sort()).toEqual([...ids].sort());
  });

  it("starts each slider at its average rounded to the slider's step", () => {
    for (const f of FACTORS) expect(BASELINE[f.id]).toBe(Math.round(BASELINE_AVERAGES[f.id] / f.step) * f.step);
  });

  it("keeps every average and starting value on the factor's scale", () => {
    for (const f of FACTORS) {
      for (const v of [BASELINE_AVERAGES[f.id], BASELINE[f.id]]) {
        expect(v).toBeGreaterThanOrEqual(f.min);
        expect(v).toBeLessThanOrEqual(f.max);
      }
      expect(Number.isInteger(BASELINE[f.id])).toBe(true);
    }
  });
});

describe("the lifestyle factors", () => {
  it("has the survey's five answers for each, and for no other factor", () => {
    expect(Object.keys(LIFESTYLE_ANSWERS).sort()).toEqual(lifestyle.map((f) => f.id).sort());
    for (const f of lifestyle) {
      expect(LIFESTYLE_ANSWERS[f.id]).toHaveLength(5);
      expect(new Set(LIFESTYLE_ANSWERS[f.id]).size).toBe(5);
    }
  });

  it("has a reading aid for each, and for no other factor", () => {
    expect(Object.keys(LIFESTYLE_HINTS).sort()).toEqual(lifestyle.map((f) => f.id).sort());
    for (const f of lifestyle) expect(LIFESTYLE_HINTS[f.id].trim()).not.toBe("");
  });

  it("says in each reading aid what the two ends of the scale mean", () => {
    for (const f of lifestyle) {
      expect(LIFESTYLE_HINTS[f.id]).toContain(`${f.min} is`);
      expect(LIFESTYLE_HINTS[f.id]).toContain(`${f.max} is`);
      const answers = LIFESTYLE_ANSWERS[f.id];
      expect(LIFESTYLE_HINTS[f.id].toLowerCase()).toContain(answers[0].toLowerCase());
      expect(LIFESTYLE_HINTS[f.id].toLowerCase()).toContain(answers[answers.length - 1].toLowerCase());
    }
  });
});

describe("the demo's numbers", () => {
  it("is a team of twenty, moved three factors at a time", () => {
    expect(TEAM_SIZE).toBe(20);
    expect(OPTIMIZER_MOVES).toBe(3);
    expect(OPTIMIZER_MOVES).toBeLessThanOrEqual(FACTORS.length);
  });

  it("caps the home demo below the top of the scale, and above every starting value", () => {
    for (const f of FACTORS) {
      expect(DEMO_CAP).toBeLessThan(f.max);
      expect(DEMO_CAP).toBeGreaterThan(BASELINE[f.id]);
    }
    expect(DEMO_CAP).toBe(7);
  });

  it("is marked verified, so the teaser shows numbers", () => {
    expect(MODEL_VERIFIED).toBe(true);
  });
});
