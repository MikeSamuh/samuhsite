import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { BASELINE, FACTORS } from "@/components/teamq-teaser/model";
import models from "@/lib/teaser/models.json";
import { bestForProductiveDays, score } from "@/lib/teaser/score";

const LIFESTYLE = ["exercise_freq_ord", "UPF_freq_ord"];

/** What the demonstration team reported, read from the rows in
 *  src/lib/teaser/score.ts itself, so no figure is copied here. */
const SOURCE = fs.readFileSync(path.join(process.cwd(), "src", "lib", "teaser", "score.ts"), "utf8");
const TEAM = [...SOURCE.matchAll(/\{ a: \[([\d, ]+)\], mhq: (-?[\d.]+), unable: (\d+), reduced: (\d+) \}/g)].map((m) => ({
  a: m[1].split(",").map(Number),
  mhq: Number(m[2]),
  unable: Number(m[3]),
  reduced: Number(m[4]),
}));
const constant = (name: string) => Number(SOURCE.match(new RegExp(`const ${name} = ([\\d.]+);`))?.[1]);
const mean = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0) / numbers.length;

const all = (value: (factor: (typeof FACTORS)[number]) => number) => Object.fromEntries(FACTORS.map((f) => [f.id, value(f)]));

describe("the models", () => {
  it("take the eleven factors, in the sliders' order", () => {
    expect(models.features).toEqual(FACTORS.map((f) => f.id));
    expect(models.features).toHaveLength(11);
  });

  it.each(["mhq", "unprod"] as const)("%s is trees that can be walked: every split leads to a node or a leaf that is there", (name) => {
    const trees = models[name];
    expect(trees.length).toBeGreaterThan(0);
    for (const tree of trees) {
      const nodes = tree.f.length;
      expect([tree.t.length, tree.l.length, tree.r.length]).toEqual([nodes, nodes, nodes]);
      expect(tree.v).toHaveLength(nodes + 1);
      expect(tree.root).toBeLessThan(Math.max(nodes, 1));
      for (const feature of tree.f) {
        expect(feature).toBeGreaterThanOrEqual(0);
        expect(feature).toBeLessThan(models.features.length);
      }
      for (const child of [...tree.l, ...tree.r]) {
        if (child >= 0) expect(child).toBeLessThan(nodes);
        else expect(-child - 1).toBeLessThan(tree.v.length);
      }
      for (const value of [...tree.t, ...tree.v]) expect(Number.isFinite(value)).toBe(true);
    }
  });
});

describe("the demonstration team", () => {
  it("is 20 rows, one answer per factor, each on the scale the models were trained on", () => {
    expect(TEAM).toHaveLength(20);
    for (const member of TEAM) {
      expect(member.a).toHaveLength(FACTORS.length);
      member.a.forEach((answer, column) => {
        const factor = FACTORS[column];
        const [lo, hi] = LIFESTYLE.includes(factor.id) ? [1, 5] : [factor.min, factor.max];
        expect(answer).toBeGreaterThanOrEqual(lo);
        expect(answer).toBeLessThanOrEqual(hi);
      });
    }
  });

  it("averages, factor by factor, to the baseline the sliders start at", () => {
    FACTORS.forEach((factor, column) => {
      const average = mean(TEAM.map((member) => member.a[column]));
      // a lifestyle answer of v on the survey's 1 to 5 is shown as 2v - 1
      const shown = LIFESTYLE.includes(factor.id) ? 2 * average - 1 : average;
      expect(Math.round(shown), factor.id).toBe(BASELINE[factor.id]);
    });
  });
});

describe("score", () => {
  it("at the baseline is what the team measured: its mean MHQ, and its working days less the days lost", () => {
    const workingDays = constant("WORKING_DAYS");
    const reducedWeight = constant("REDUCED_DAY_WEIGHT");
    expect([workingDays, reducedWeight]).toEqual([22, 0.3]);
    const measured = score(BASELINE);
    expect(measured.mhq).toBeCloseTo(mean(TEAM.map((m) => m.mhq)), 9);
    expect(measured.days).toBeCloseTo(workingDays - mean(TEAM.map((m) => m.unable + reducedWeight * m.reduced)), 9);
  });

  it("gives the same answer for the same sliders, and does not change what it is given", () => {
    const values = { ...BASELINE, work_amount: 8 };
    const before = JSON.stringify(values);
    expect(score(values)).toEqual(score({ ...values }));
    expect(JSON.stringify(values)).toBe(before);
  });

  it("moves when a slider moves", () => {
    const base = score(BASELINE);
    const moved = FACTORS.filter((factor) => {
      const s = score({ ...BASELINE, [factor.id]: factor.max });
      return s.mhq !== base.mhq || s.days !== base.days;
    });
    expect(moved.length).toBeGreaterThan(0);
  });

  it("stays a real number, and within a month's working days, at every end of every slider", () => {
    const settings = [all((f) => f.min), all((f) => f.max), ...FACTORS.flatMap((f) => [{ ...BASELINE, [f.id]: f.min }, { ...BASELINE, [f.id]: f.max }])];
    for (const values of settings) {
      const s = score(values);
      expect(Number.isFinite(s.mhq)).toBe(true);
      expect(Number.isFinite(s.days)).toBe(true);
      expect(s.days).toBeGreaterThan(0);
      expect(s.days).toBeLessThanOrEqual(constant("WORKING_DAYS"));
    }
  });

  it("ignores a value it has no factor for", () => {
    expect(score({ ...BASELINE, sleep: 9 })).toEqual(score(BASELINE));
  });
});

describe("bestForProductiveDays", () => {
  it("moves at most three factors by default, each away from its baseline, to the top of the scale or to 7", () => {
    const answer = bestForProductiveDays();
    expect(answer.levers.length).toBeGreaterThan(0);
    expect(answer.levers.length).toBeLessThanOrEqual(3);
    for (const lever of answer.levers) {
      const factor = FACTORS.find((f) => f.id === lever.id);
      expect(lever.label).toBe(factor?.label);
      expect(lever.value).not.toBe(BASELINE[lever.id]);
      expect(lever.value).toBeGreaterThan(BASELINE[lever.id]);
      expect(LIFESTYLE.includes(lever.id) ? [factor?.max] : [factor?.max, 7]).toContain(lever.value);
    }
  });

  it("gives the sliders as they stand after the moves: the levers moved, every other factor at its baseline", () => {
    const answer = bestForProductiveDays();
    const moved = Object.fromEntries(answer.levers.map((l) => [l.id, l.value]));
    expect(answer.values).toEqual({ ...BASELINE, ...moved });
  });

  it("scores those sliders as score() does", () => {
    const answer = bestForProductiveDays();
    expect(answer.score).toEqual(score(answer.values));
  });

  it("gives at least the days the team has now, and no fewer than any single move to the top", () => {
    const best = bestForProductiveDays().score.days;
    expect(best).toBeGreaterThanOrEqual(score(BASELINE).days);
    for (const factor of FACTORS) expect(best).toBeGreaterThanOrEqual(score({ ...BASELINE, [factor.id]: factor.max }).days);
  });

  it("searches once for each question and remembers the answer", () => {
    expect(bestForProductiveDays()).toBe(bestForProductiveDays(3, 9));
    expect(bestForProductiveDays(3, 7)).toBe(bestForProductiveDays(3, 7));
    expect(bestForProductiveDays(3, 7)).not.toBe(bestForProductiveDays(3, 9));
  });

  it("never pushes a lever past the cap: the home demo asks for 7", () => {
    const capped = bestForProductiveDays(3, 7);
    for (const lever of capped.levers) expect(lever.value).toBeLessThanOrEqual(7);
    for (const value of Object.values(capped.values)) expect(value).toBeLessThanOrEqual(7);
    // the capped search looks at a part of what the full search looks at
    expect(capped.score.days).toBeLessThanOrEqual(bestForProductiveDays(3, 9).score.days);
  });

  it("does no worse with more levers to move", () => {
    const days = [0, 1, 2, 3].map((k) => bestForProductiveDays(k).score.days);
    expect(days).toEqual([...days].sort((a, b) => a - b));
  });

  it("with no lever to move, is the team as it is", () => {
    const none = bestForProductiveDays(0);
    expect(none.levers).toEqual([]);
    expect(none.values).toEqual(BASELINE);
    expect(none.score).toEqual(score(BASELINE));
  });

  it("with one lever, moves one factor", () => {
    const one = bestForProductiveDays(1);
    expect(one.levers.length).toBeLessThanOrEqual(1);
    for (const factor of FACTORS) expect(one.score.days).toBeGreaterThanOrEqual(score({ ...BASELINE, [factor.id]: factor.max }).days);
  });
});
