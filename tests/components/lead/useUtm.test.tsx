import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useUtm } from "@/components/lead/useUtm";

const STORAGE_KEY = "samuh:utm";

beforeEach(() => {
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/");
});

afterEach(() => {
  window.history.replaceState(null, "", "/");
});

describe("useUtm", () => {
  it("reads the three UTM params from the query string", () => {
    window.history.replaceState(null, "", "/?utm_source=newsletter&utm_medium=email&utm_campaign=launch&other=1");
    const { result } = renderHook(() => useUtm());
    expect(result.current).toEqual({ source: "newsletter", medium: "email", campaign: "launch" });
  });

  it("keeps what it read for the session", () => {
    window.history.replaceState(null, "", "/?utm_source=newsletter");
    renderHook(() => useUtm());
    expect(JSON.parse(window.sessionStorage.getItem(STORAGE_KEY) ?? "null")).toEqual({ source: "newsletter" });
  });

  it("returns the stored params on a page that has none in its URL", () => {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ source: "ad", campaign: "spring" }));
    const { result } = renderHook(() => useUtm());
    expect(result.current).toEqual({ source: "ad", campaign: "spring" });
  });

  it("lets the params in the URL replace the stored ones", () => {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ source: "old" }));
    window.history.replaceState(null, "", "/?utm_medium=social");
    const { result } = renderHook(() => useUtm());
    expect(result.current).toEqual({ source: undefined, medium: "social", campaign: undefined });
    expect(JSON.parse(window.sessionStorage.getItem(STORAGE_KEY) ?? "null")).toEqual({ medium: "social" });
  });

  it("returns nothing when there are no params and nothing is stored", () => {
    const { result } = renderHook(() => useUtm());
    expect(result.current).toEqual({});
  });

  it("returns nothing when the stored value is not JSON", () => {
    window.sessionStorage.setItem(STORAGE_KEY, "{not json");
    const { result } = renderHook(() => useUtm());
    expect(result.current).toEqual({});
  });

  it("still returns the URL's params when storage is blocked", () => {
    window.history.replaceState(null, "", "/?utm_source=newsletter");
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const { result } = renderHook(() => useUtm());
    expect(result.current.source).toBe("newsletter");
  });
});
