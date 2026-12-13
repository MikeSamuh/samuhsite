import "../css";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Capacity } from "@/components/teamq-teaser/Capacity";
import { MHQ_BANDS, MHQ_SCALE, mhqBand } from "@/lib/tokens";

const THRIVING = MHQ_BANDS[0];
/** the needle's turn, in degrees */
const needle = (root: HTMLElement) => parseFloat(root.querySelector<SVGLineElement>(".gauge-needle")?.style.transform.replace("rotate(", "") ?? "");
const lit = (root: HTMLElement) => Array.from(root.querySelectorAll(".gauge-band[data-on]"));

describe("Capacity", () => {
  it("names the meter with the figure, the scale and the band", () => {
    render(<Capacity value={72.44} delta="no change" />);
    expect(screen.getByRole("img", { name: `72.4 on the MHQ scale from ${MHQ_SCALE.min} to ${MHQ_SCALE.max}, in the ${mhqBand(72.44).name} band` })).toBeInTheDocument();
  });

  it("prints the figure to one decimal place, and the two ends of the scale", () => {
    const { container } = render(<Capacity value={72.44} delta="no change" />);
    expect(container.querySelector(".gauge-value")?.textContent).toBe("72.4");
    expect(Array.from(container.querySelectorAll(".gauge-end")).map((t) => t.textContent)).toEqual([String(MHQ_SCALE.min), String(MHQ_SCALE.max)]);
  });

  it("says how many points the team is from Thriving, to the whole point", () => {
    const { container } = render(<Capacity value={72.44} delta="no change" />);
    expect(container.querySelector(".capacity-line")?.textContent).toBe(`${Math.round(THRIVING.min - 72.44)} points from ${THRIVING.name}.`);
  });

  it("says Thriving alone once the team is there", () => {
    const { container, rerender } = render(<Capacity value={THRIVING.min} delta="no change" />);
    expect(container.querySelector(".capacity-line")?.textContent).toBe(`${THRIVING.name}.`);
    rerender(<Capacity value={THRIVING.min + 20} delta="no change" />);
    expect(container.querySelector(".capacity-line")?.textContent).toBe(`${THRIVING.name}.`);
  });

  it("draws the six bands and lights the one the figure is in", () => {
    const { container } = render(<Capacity value={72.44} delta="no change" />);
    expect(container.querySelectorAll(".gauge-band")).toHaveLength(MHQ_BANDS.length);
    expect(lit(container)).toHaveLength(1);
    expect((lit(container)[0] as SVGPathElement).style.getPropertyValue("--band")).toBe(`var(--band-${mhqBand(72.44).id})`);
  });

  it.each(MHQ_BANDS.map((b) => [b.name, b] as const))("puts a figure at the foot of %s in that band", (_name, band) => {
    render(<Capacity value={band.min} delta="no change" />);
    expect(screen.getByRole("img").getAttribute("aria-label")).toContain(`in the ${band.name} band`);
  });

  it("turns the needle along the half circle: flat left at the bottom of the scale, flat right at the top, upright in the middle", () => {
    const { container, rerender } = render(<Capacity value={MHQ_SCALE.min} delta="no change" />);
    expect(needle(container)).toBe(0);
    rerender(<Capacity value={MHQ_SCALE.max} delta="no change" />);
    expect(needle(container)).toBe(180);
    rerender(<Capacity value={(MHQ_SCALE.min + MHQ_SCALE.max) / 2} delta="no change" />);
    expect(needle(container)).toBe(90);
  });

  it("holds the needle at the end of the meter for a figure off the scale, and still prints the figure", () => {
    const { container, rerender } = render(<Capacity value={MHQ_SCALE.max + 50} delta="no change" />);
    expect(needle(container)).toBe(180);
    expect(container.querySelector(".gauge-value")?.textContent).toBe((MHQ_SCALE.max + 50).toFixed(1));
    rerender(<Capacity value={MHQ_SCALE.min - 50} delta="no change" />);
    expect(needle(container)).toBe(0);
    expect(screen.getByRole("img").getAttribute("aria-label")).toContain(`in the ${MHQ_BANDS[MHQ_BANDS.length - 1].name} band`);
  });

  it("shows the change it is given", () => {
    render(<Capacity value={72.44} delta="+3.1" />);
    expect(screen.getByText("+3.1")).toHaveClass("teaser-delta");
  });

  it("is neither dimmed nor lit unless the tour asks", () => {
    const { container, rerender } = render(<Capacity value={72.44} delta="no change" />);
    expect(container.querySelector(".teaser-capacity")).not.toHaveAttribute("data-dim");
    expect(container.querySelector(".teaser-delta")).not.toHaveAttribute("data-lit");
    rerender(<Capacity value={72.44} delta="no change" dim lit />);
    expect(container.querySelector(".teaser-capacity")).toHaveAttribute("data-dim", "true");
    expect(container.querySelector(".teaser-delta")).toHaveAttribute("data-lit", "true");
  });

  it("calls the figure capacity to perform, not a TeamQ score, and claims no validation", () => {
    const { container } = render(<Capacity value={72.44} delta="no change" />);
    expect(screen.getByText("Capacity to perform")).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/TeamQ score/i);
    expect(container.textContent).not.toMatch(/validated/i);
    expect(screen.getByRole("img").getAttribute("aria-label")).not.toMatch(/TeamQ score|validated/i);
  });
});
