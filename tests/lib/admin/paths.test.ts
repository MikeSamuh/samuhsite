import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ADMIN_API, ADMIN_BASE } from "@/lib/admin/paths";

describe("the admin's paths", () => {
  it("are /hq-7h3k and its API under /api", () => {
    expect(ADMIN_BASE).toBe("/hq-7h3k");
    expect(ADMIN_API).toBe(`/api${ADMIN_BASE}`);
  });

  it("match the two folders that serve them", () => {
    const app = path.join(process.cwd(), "src", "app");
    expect(fs.existsSync(path.join(app, ADMIN_BASE))).toBe(true);
    expect(fs.existsSync(path.join(app, ADMIN_API))).toBe(true);
  });
});
