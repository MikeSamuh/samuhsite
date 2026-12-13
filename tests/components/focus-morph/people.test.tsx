import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { OrgFigure, PERSON, Person, PersonDefs, bust, type OrgLevel } from "@/components/focus-morph/people";

describe("bust", () => {
  it("draws the closed shape under a head centred on x, from foot to shoulder and back", () => {
    const d = bust(100);
    expect(d).toBe(`M ${100 - PERSON.halfW} ${PERSON.footY} V ${PERSON.shoulderY} A ${PERSON.halfW} ${PERSON.halfW} 0 0 1 ${100 + PERSON.halfW} ${PERSON.shoulderY} V ${PERSON.footY} Z`);
  });

  it("moves with x and keeps its width", () => {
    const xs = (d: string) => [Number(d.split(" ")[1]), Number(d.split(" ")[11])];
    const [l0, r0] = xs(bust(0));
    const [l1, r1] = xs(bust(250));
    expect(r0 - l0).toBe(PERSON.halfW * 2);
    expect(r1 - l1).toBe(PERSON.halfW * 2);
    expect(l1 - l0).toBe(250);
  });
});

describe("Person and PersonDefs", () => {
  it("draws a person through the mask the defs declare", () => {
    const { container } = render(<svg><PersonDefs /><Person x={12.345} /></svg>);
    const mask = container.querySelector("mask");
    const person = container.querySelector(".L-fm-person");
    expect(mask).toHaveAttribute("id");
    expect(person?.querySelector("rect")).toHaveAttribute("mask", `url(#${mask?.id})`);
    expect(person).toHaveAttribute("transform", "translate(12.35 0)");
  });

  it("takes the mask from the client's drawing", () => {
    const { container } = render(<svg><PersonDefs /></svg>);
    expect(container.querySelector("mask image")).toHaveAttribute("href", "/icons/individual-lines.png");
  });
});

describe("OrgFigure", () => {
  const cases: [OrgLevel, string, number, number][] = [
    ["one", "One person", 1, 1],
    ["team", "One team: a leader and their people", 4, 1],
    ["teams", "Several teams", 12, 3],
  ];

  it.each(cases)("at %s: a picture named %s, with %i people in %i ring(s)", (level, name, people, rings) => {
    const { container } = render(<OrgFigure level={level} />);
    const pic = screen.getByRole("img", { name });
    expect(pic).toHaveAttribute("data-level", level);
    expect(container.querySelectorAll(".L-fm-person")).toHaveLength(people);
    expect(container.querySelectorAll(".L-org-ring")).toHaveLength(rings);
    expect(container.querySelectorAll("mask")).toHaveLength(1);
  });
});
