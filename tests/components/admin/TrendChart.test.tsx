import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TrendChart } from "@/components/admin/TrendChart";
import { rect } from "../helpers";

// the chart's own frame: 720 wide, 36 of padding each side
const W = 720;
const PX = 36;
const points = [
  { date: "20261201", value: 10 },
  { date: "20261202", value: 1200 },
  { date: "20261203", value: 40 },
  { date: "20261204", value: 20 },
  { date: "20261205", value: 30 },
];
/** the x of point i, in the frame */
const xOf = (i: number) => PX + (i / (points.length - 1)) * (W - PX * 2);

function hover(i: number) {
  const svg = screen.getByRole("img");
  // drawn at its frame's own width, so a pixel is a unit
  vi.spyOn(svg, "getBoundingClientRect").mockReturnValue(rect(0, 220, 0, W));
  fireEvent.mouseMove(svg, { clientX: xOf(i) });
  return svg;
}

describe("TrendChart", () => {
  it("says there is not enough to draw with fewer than two days", () => {
    const { rerender } = render(<TrendChart points={[]} label="Visitors" />);
    expect(screen.getByText("Not enough days yet to draw a line.")).toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    rerender(<TrendChart points={[points[0]]} label="Visitors" />);
    expect(screen.getByText("Not enough days yet to draw a line.")).toBeInTheDocument();
  });

  it("draws one line, named for its series", () => {
    const { container } = render(<TrendChart points={points} label="Visitors" />);
    expect(screen.getByRole("img", { name: "Visitors by day" })).toBeInTheDocument();
    const line = container.querySelector(".adm-chart-line")?.getAttribute("d") ?? "";
    expect(line.startsWith("M")).toBe(true);
    expect(line.match(/[ML]/g)).toHaveLength(points.length);
    expect(container.querySelector(".adm-chart-area")?.getAttribute("d")?.endsWith("Z")).toBe(true);
  });

  it("labels the axis from nought to the highest value, and the first, middle and last day", () => {
    const { container } = render(<TrendChart points={points} label="Visitors" />);
    const labels = Array.from(container.querySelectorAll(".adm-chart-axis")).map((t) => t.textContent);
    expect(labels).toEqual(["0", "600", "1200", "01 Dec", "03 Dec", "05 Dec"]);
  });

  it("keeps a flat line of noughts on the chart", () => {
    const { container } = render(<TrendChart points={[{ date: "20261201", value: 0 }, { date: "20261202", value: 0 }]} label="Visitors" />);
    const line = container.querySelector(".adm-chart-line")?.getAttribute("d") ?? "";
    expect(line).not.toContain("NaN");
    expect(Array.from(container.querySelectorAll(".adm-chart-axis")).map((t) => t.textContent).slice(0, 3)).toEqual(["0", "1", "1"]);
  });

  it("shows no tooltip until the pointer is on it", () => {
    render(<TrendChart points={points} label="Visitors" />);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("shows the day and its value under the pointer", () => {
    const { container } = render(<TrendChart points={points} label="Visitors" />);
    hover(1);
    expect(screen.getByRole("status")).toHaveTextContent(`02 Dec · ${(1200).toLocaleString()} visitors`);
    expect(container.querySelector("circle")).toHaveAttribute("cx", String(xOf(1)));
  });

  it("snaps to the nearest day, and holds at the ends", () => {
    render(<TrendChart points={points} label="Visitors" />);
    const svg = hover(3);
    fireEvent.mouseMove(svg, { clientX: xOf(3) + 20 });
    expect(screen.getByRole("status")).toHaveTextContent("04 Dec · 20 visitors");
    fireEvent.mouseMove(svg, { clientX: -500 });
    expect(screen.getByRole("status")).toHaveTextContent("01 Dec · 10 visitors");
    fireEvent.mouseMove(svg, { clientX: 5000 });
    expect(screen.getByRole("status")).toHaveTextContent("05 Dec · 30 visitors");
  });

  it("takes the tooltip away when the pointer leaves", () => {
    const { container } = render(<TrendChart points={points} label="Visitors" />);
    const svg = hover(2);
    expect(screen.getByRole("status")).toBeInTheDocument();
    fireEvent.mouseLeave(svg);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(container.querySelector("circle")).not.toBeInTheDocument();
  });
});
