import { describe, expect, it } from "vitest";
import { DIAL, FULLY_LOADED_COST, RECOVERABLE, TEAM_SIZE, WORK_DAYS, days, money, teamCost } from "@/lib/performance-tax";

describe("the dial", () => {
  it("runs from the toxic end to the thriving end, both inside a working month", () => {
    expect(DIAL.toxic).toBeGreaterThan(DIAL.thriving);
    expect(DIAL.thriving).toBeGreaterThanOrEqual(0);
    expect(DIAL.toxic).toBeLessThanOrEqual(WORK_DAYS);
  });

  it("recoverable days are the toxic days less the thriving days: 12.5 less 3 is 9.5", () => {
    expect(RECOVERABLE).toBe(DIAL.toxic - DIAL.thriving);
    expect(RECOVERABLE).toBe(9.5);
  });
});

describe("teamCost", () => {
  it("is nothing for no days lost", () => {
    expect(teamCost(0)).toBe(0);
  });

  it("is the whole payroll of the team when every working day is lost", () => {
    expect(teamCost(WORK_DAYS)).toBe(FULLY_LOADED_COST * TEAM_SIZE);
  });

  it("scales with the days", () => {
    expect(teamCost(2)).toBeCloseTo(2 * teamCost(1), 6);
    expect(teamCost(DIAL.toxic) - teamCost(DIAL.thriving)).toBeCloseTo(teamCost(RECOVERABLE), 6);
  });

  it("gives the figures the file's own note states", () => {
    // one day is about $52,273 a year for a team of ten; 9.5 days is
    // $496,591, which is $653,409 less the thriving team's $156,818
    expect(money(teamCost(1))).toBe("$52,273");
    expect(money(teamCost(RECOVERABLE))).toBe("$496,591");
    expect(money(teamCost(DIAL.toxic))).toBe("$653,409");
    expect(money(teamCost(DIAL.thriving))).toBe("$156,818");
  });
});

describe("money", () => {
  it("rounds to the dollar and groups the thousands", () => {
    expect(money(0)).toBe("$0");
    expect(money(999.4)).toBe("$999");
    expect(money(999.5)).toBe("$1,000");
    expect(money(FULLY_LOADED_COST)).toBe("$115,000");
    expect(money(FULLY_LOADED_COST * TEAM_SIZE)).toBe("$1,150,000");
  });
});

describe("days", () => {
  it("shows one decimal place, always", () => {
    expect(days(RECOVERABLE)).toBe("9.5");
    expect(days(DIAL.thriving)).toBe("3.0");
    expect(days(0)).toBe("0.0");
    expect(days(4.26)).toBe("4.3");
  });
});
