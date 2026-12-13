import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BarChart, CHART_FACTORS, CHART_RELATIONSHIPS, type ChartDef } from "@/components/science/BarChart";

const view = (chart: ChartDef) => render(<BarChart n="Figure 1" title="What matters" note="A note under the title." chart={chart} />);

describe("BarChart", () => {
  it("is a figure with its number, title and note as the caption", () => {
    view(CHART_FACTORS);
    const figure = screen.getByRole("figure");
    expect(within(figure).getByRole("heading", { level: 3, name: "What matters" })).toBeInTheDocument();
    expect(figure).toHaveTextContent("Figure 1");
    expect(figure).toHaveTextContent("A note under the title.");
    expect(figure.querySelector("figcaption")).toBeInTheDocument();
  });

  it("draws a bar for every row, as wide as its value", () => {
    const { container } = view(CHART_FACTORS);
    const rows = container.querySelectorAll(".L-chart-row:not(.L-chart-scale)");
    expect(rows).toHaveLength(CHART_FACTORS.rows.length);
    rows.forEach((row, i) => {
      const r = CHART_FACTORS.rows[i];
      expect(row.querySelector(".L-chart-label")).toHaveTextContent(r.label);
      expect(row.querySelector<HTMLElement>(".L-chart-bar")?.style.width).toBe(`${r.value}%`);
    });
  });

  it("reads each value aloud as about n of 100, and prints no other figure for it", () => {
    const { container } = view(CHART_FACTORS);
    const said = Array.from(container.querySelectorAll(".L-chart-sr")).map((el) => el.textContent);
    expect(said).toEqual(CHART_FACTORS.rows.map((r) => `about ${r.value} of 100`));
  });

  it("hides the legend and the scale from assistive technology, and shows the scale's six ticks", () => {
    const { container } = view(CHART_FACTORS);
    expect(container.querySelector(".L-chart-legend")).toHaveAttribute("aria-hidden", "true");
    const scale = container.querySelector(".L-chart-scale");
    expect(scale).toHaveAttribute("aria-hidden", "true");
    const ticks = Array.from(container.querySelectorAll<HTMLElement>(".L-chart-ticks span"));
    expect(ticks.map((t) => t.textContent)).toEqual(["0", "20", "40", "60", "80", "100"]);
    expect(ticks.map((t) => t.style.left)).toEqual(["0%", "20%", "40%", "60%", "80%", "100%"]);
  });

  it("names the axis under the scale", () => {
    view(CHART_FACTORS);
    expect(screen.getByText(CHART_FACTORS.axis)).toBeInTheDocument();
  });

  it("gives one legend key to a chart with one series", () => {
    const { container } = view(CHART_FACTORS);
    const keys = container.querySelectorAll(".L-chart-legend li");
    expect(keys).toHaveLength(1);
    expect(keys[0]).toHaveTextContent(CHART_FACTORS.legend[0]);
    expect(container.querySelectorAll('.L-chart-bar[data-tone="quiet"]')).toHaveLength(0);
  });

  it("gives two keys to a chart with a comparison series, and draws that series quiet", () => {
    const { container } = view(CHART_RELATIONSHIPS);
    const keys = container.querySelectorAll(".L-chart-legend li");
    expect(Array.from(keys).map((k) => k.textContent)).toEqual([...CHART_RELATIONSHIPS.legend]);
    const tones = Array.from(container.querySelectorAll(".L-chart-bar")).map((b) => b.getAttribute("data-tone"));
    expect(tones).toEqual(CHART_RELATIONSHIPS.rows.map((r) => r.tone ?? "accent"));
    expect(tones.filter((t) => t === "quiet")).toHaveLength(CHART_RELATIONSHIPS.rows.filter((r) => r.tone === "quiet").length);
  });
});

describe("the two charts' data", () => {
  it.each([
    ["CHART_FACTORS", CHART_FACTORS],
    ["CHART_RELATIONSHIPS", CHART_RELATIONSHIPS],
  ])("%s keeps every value on the 0 to 100 scale, with a label for each and no label twice", (_name, chart) => {
    for (const r of chart.rows) {
      expect(r.value).toBeGreaterThanOrEqual(0);
      expect(r.value).toBeLessThanOrEqual(100);
      expect(r.label.trim()).not.toBe("");
    }
    expect(new Set(chart.rows.map((r) => r.label)).size).toBe(chart.rows.length);
    expect(chart.axis).not.toBe("");
  });
});
