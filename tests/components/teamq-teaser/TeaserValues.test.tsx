import { act, render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { TeaserValues, useTeaserValues } from "@/components/teamq-teaser/TeaserValues";
import { BASELINE, FACTORS } from "@/components/teamq-teaser/model";

const first = FACTORS[0];

function Reader({ name }: { name: string }) {
  const [values] = useTeaserValues();
  return <output aria-label={name}>{values[first.id]}</output>;
}
function Mover() {
  const [, setValues] = useTeaserValues();
  return <button type="button" onClick={() => setValues((v) => ({ ...v, [first.id]: first.max }))}>Move</button>;
}

describe("useTeaserValues", () => {
  it("starts at the baseline with no provider around", () => {
    const { result } = renderHook(() => useTeaserValues());
    expect(result.current[0]).toEqual(BASELINE);
  });

  it("holds its own state with no provider around", () => {
    const { result } = renderHook(() => useTeaserValues());
    act(() => result.current[1]({ ...BASELINE, [first.id]: first.min }));
    expect(result.current[0][first.id]).toBe(first.min);
  });

  it("does not share state between two components with no provider", async () => {
    render(<><Mover /><Reader name="reader" /></>);
    await userEvent.click(screen.getByRole("button", { name: "Move" }));
    expect(screen.getByRole("status", { name: "reader" })).toHaveTextContent(String(BASELINE[first.id]));
  });
});

describe("TeaserValues", () => {
  it("starts its children at the baseline", () => {
    render(<TeaserValues><Reader name="reader" /></TeaserValues>);
    expect(screen.getByRole("status", { name: "reader" })).toHaveTextContent(String(BASELINE[first.id]));
  });

  it("starts them where it is told to", () => {
    render(<TeaserValues initial={{ ...BASELINE, [first.id]: first.min }}><Reader name="reader" /></TeaserValues>);
    expect(screen.getByRole("status", { name: "reader" })).toHaveTextContent(String(first.min));
  });

  it("shares one state between everything inside it", async () => {
    render(<TeaserValues><Mover /><Reader name="one" /><Reader name="two" /></TeaserValues>);
    await userEvent.click(screen.getByRole("button", { name: "Move" }));
    expect(screen.getByRole("status", { name: "one" })).toHaveTextContent(String(first.max));
    expect(screen.getByRole("status", { name: "two" })).toHaveTextContent(String(first.max));
  });

  it("keeps two providers apart", async () => {
    render(<><TeaserValues><Mover /><Reader name="inside" /></TeaserValues><TeaserValues><Reader name="other" /></TeaserValues></>);
    await userEvent.click(screen.getByRole("button", { name: "Move" }));
    expect(screen.getByRole("status", { name: "inside" })).toHaveTextContent(String(first.max));
    expect(screen.getByRole("status", { name: "other" })).toHaveTextContent(String(BASELINE[first.id]));
  });
});
