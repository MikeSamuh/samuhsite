import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { JsonLd } from "@/components/site/JsonLd";

const block = (container: HTMLElement) => container.querySelector('script[type="application/ld+json"]');

describe("JsonLd", () => {
  it("renders one schema.org script block that parses back to the data", () => {
    const data = { "@context": "https://schema.org", "@type": "Organization", name: "SAMUH", sameAs: ["https://example.org/a"] };
    const { container } = render(<JsonLd data={data} />);
    expect(container.querySelectorAll("script")).toHaveLength(1);
    expect(JSON.parse(block(container)?.textContent ?? "")).toEqual(data);
  });

  it("escapes every < so a value can never close the script", () => {
    const data = { name: "</script><script>alert(1)</script>", note: "a < b" };
    const { container } = render(<JsonLd data={data} />);
    const text = block(container)?.textContent ?? "";
    expect(text).not.toContain("<");
    expect(text).toContain("\\u003c/script>");
    expect(container.querySelectorAll("script")).toHaveLength(1);
    expect(JSON.parse(text)).toEqual(data);
  });
});
