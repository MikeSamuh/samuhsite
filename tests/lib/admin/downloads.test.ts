import { describe, expect, it, vi } from "vitest";
import { countDownload, downloadStat } from "@/lib/admin/downloads";
import { memoryStore, storeKeys } from "../../helpers/store";

describe("download counts", () => {
  it("reads zero and no date for a file nobody has downloaded", async () => {
    expect(await downloadStat("case-study")).toEqual({ count: 0, last: "" });
    expect(storeKeys()).toEqual([]);
  });

  it("counts the home's case study under the key it has always had", async () => {
    await countDownload("case-study");
    expect(storeKeys()).toEqual(["stats:case-study-downloads"]);
  });

  it("counts any other file under stats:downloads:<slug>", async () => {
    await countDownload("professional-services-case-study");
    expect(storeKeys()).toEqual(["stats:downloads:professional-services-case-study"]);
  });

  it("adds one each time and records when", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-03T10:00:00.000Z"));
    await countDownload("case-study");
    vi.setSystemTime(new Date("2026-12-04T11:30:00.000Z"));
    await countDownload("case-study");
    expect(await downloadStat("case-study")).toEqual({ count: 2, last: "2026-12-04T11:30:00.000Z" });
  });

  it("keeps each file's count apart", async () => {
    await countDownload("case-study");
    await countDownload("other");
    await countDownload("other");
    expect((await downloadStat("case-study"))?.count).toBe(1);
    expect((await downloadStat("other"))?.count).toBe(2);
  });

  it("stores a number and a time, nothing about who", async () => {
    await countDownload("case-study");
    const rec = await memoryStore.get<Record<string, unknown>>("stats:case-study-downloads");
    expect(Object.keys(rec ?? {}).sort()).toEqual(["count", "last"]);
  });

  it("reads null, not an error, when the store is down", async () => {
    vi.spyOn(memoryStore, "get").mockRejectedValue(new Error("store down"));
    expect(await downloadStat("case-study")).toBeNull();
  });

  it("lets a failed count throw, for the route to catch", async () => {
    vi.spyOn(memoryStore, "set").mockRejectedValue(new Error("store down"));
    await expect(countDownload("case-study")).rejects.toThrow("store down");
  });
});
