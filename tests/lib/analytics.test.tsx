import { afterEach, describe, expect, it, vi } from "vitest";
import { track } from "@/lib/analytics";

afterEach(() => {
  delete window.gtag;
});

describe("track", () => {
  it("sends the event and its parameters to the GA4 tag", () => {
    const gtag = vi.fn();
    window.gtag = gtag;
    track("lead_submit", { flow: "contact" });
    track("teaser_interact", { factor: "work_amount" });
    expect(gtag.mock.calls).toEqual([
      ["event", "lead_submit", { flow: "contact" }],
      ["event", "teaser_interact", { factor: "work_amount" }],
    ]);
  });

  it("sends an event that has no parameters without any", () => {
    const gtag = vi.fn();
    window.gtag = gtag;
    track("booking_open");
    expect(gtag).toHaveBeenCalledWith("event", "booking_open", undefined);
  });

  it("does nothing, and does not throw, until the tag is on the page", () => {
    expect(window.gtag).toBeUndefined();
    expect(() => track("case_study_download")).not.toThrow();
  });

  it("does nothing when gtag is something other than a function", () => {
    Object.assign(window, { gtag: "not yet" });
    expect(() => track("start_submit", { intent: "leadq" })).not.toThrow();
  });

  it("does nothing on the server, where there is no window", () => {
    const gtag = vi.fn();
    window.gtag = gtag;
    const real = window;
    vi.stubGlobal("window", undefined);
    try {
      expect(() => track("lead_submit", { flow: "talk" })).not.toThrow();
    } finally {
      vi.stubGlobal("window", real);
    }
    expect(gtag).not.toHaveBeenCalled();
  });
});
