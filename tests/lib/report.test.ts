import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { REPORT } from "@/lib/report";

describe("REPORT", () => {
  it("has a title and a kicker", () => {
    expect(REPORT.title.trim()).not.toBe("");
    expect(REPORT.kicker.trim()).not.toBe("");
    expect(`${REPORT.title}${REPORT.kicker}`).not.toContain(String.fromCharCode(0x2014));
  });

  it("links to sapienlabs.org, over https: the report is not rehosted", () => {
    for (const link of [REPORT.page, REPORT.pdf]) {
      const url = new URL(link);
      expect(url.protocol).toBe("https:");
      expect(url.hostname).toBe("sapienlabs.org");
    }
    expect(new URL(REPORT.pdf).pathname).toMatch(/\.pdf$/);
  });

  it("shows a cover that is in public/, with its size", () => {
    expect(REPORT.cover).toMatch(/^\//);
    expect(fs.existsSync(path.join(process.cwd(), "public", REPORT.cover))).toBe(true);
    for (const side of [REPORT.coverWidth, REPORT.coverHeight]) {
      expect(Number.isInteger(side)).toBe(true);
      expect(side).toBeGreaterThan(0);
    }
  });
});
