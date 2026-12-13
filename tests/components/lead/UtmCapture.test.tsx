import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { UtmCapture } from "@/components/lead/UtmCapture";

beforeEach(() => {
  window.sessionStorage.clear();
});

afterEach(() => {
  window.history.replaceState(null, "", "/");
});

describe("UtmCapture", () => {
  it("renders nothing", () => {
    const { container } = render(<UtmCapture />);
    expect(container).toBeEmptyDOMElement();
  });

  it("stores the UTM params of the page the visitor lands on", () => {
    window.history.replaceState(null, "", "/about?utm_source=linkedin&utm_campaign=q4");
    render(<UtmCapture />);
    expect(JSON.parse(window.sessionStorage.getItem("samuh:utm") ?? "null")).toEqual({ source: "linkedin", campaign: "q4" });
  });

  it("stores nothing on a page without UTM params", () => {
    window.history.replaceState(null, "", "/about?ref=x");
    render(<UtmCapture />);
    expect(window.sessionStorage.getItem("samuh:utm")).toBeNull();
  });
});
