import "../css";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { HomeTeamQ } from "@/components/teamq-teaser/HomeTeamQ";
import type { Answer } from "@/components/teamq-teaser/TeamQTeaser";
import { BASELINE, DEMO_CAP, FACTORS, TEAM_SIZE } from "@/components/teamq-teaser/model";
import { DEFAULTS } from "@/lib/content/defaults";
import { ROUTES } from "@/lib/site";
import { mhqBand } from "@/lib/tokens";
import { media } from "../../setup/dom";

const tool = DEFAULTS.home.tool;
const box = DEFAULTS.start.form;
// Made-up scores: the page passes what the server's model returns.
const baseline = { mhq: 61.2, days: 16.4 };
const moved = [FACTORS[0], FACTORS[7], FACTORS[8]];
const answer: Answer = {
  mhq: 68.9,
  days: 17.5,
  values: { ...BASELINE, ...Object.fromEntries(moved.map((f) => [f.id, DEMO_CAP])) },
  levers: moved.map((f) => ({ id: f.id, label: f.label, value: DEMO_CAP })),
};
const view = (over: Partial<Parameters<typeof HomeTeamQ>[0]> = {}) => render(<HomeTeamQ baseline={baseline} answer={answer} tool={tool} box={box} {...over} />);

describe("HomeTeamQ", () => {
  it("is two labelled sections: the tool, then the call-out", () => {
    view();
    const toolSection = screen.getByRole("region", { name: tool.title });
    const callout = screen.getByRole("region", { name: tool.callout });
    expect(toolSection).toHaveAttribute("id", "tool");
    expect(callout).toHaveAttribute("id", "assess");
    expect(toolSection.compareDocumentPosition(callout) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(toolSection).getByText(tool.kicker)).toBeInTheDocument();
  });

  it("says in the head who the sample team is, from the baseline it is given", () => {
    const { container } = view();
    expect(container.querySelector(".teaser-lede")?.textContent).toBe(
      `A team of ${TEAM_SIZE}, as they are today. ${baseline.days.toFixed(1)} productive days a month. Capacity to perform ${baseline.mhq.toFixed(1)}, ${mhqBand(baseline.mhq).name}.`,
    );
  });

  it("starts the tool empty: every slider at its floor, under one button", () => {
    const { container } = view();
    expect(container.querySelector(".teaser")).toHaveAttribute("data-stage", "empty");
    expect(screen.getByRole("button", { name: /Generate an example/ })).toBeEnabled();
    const sliders = Array.from(container.querySelectorAll<HTMLInputElement>("input[type=range]"));
    expect(sliders.map((s) => Number(s.value))).toEqual(FACTORS.map((f) => f.min));
  });

  it("brings the sample team in on the button", async () => {
    media.matches.add("(prefers-reduced-motion: reduce)");
    const { container } = view();
    await userEvent.click(screen.getByRole("button", { name: /Generate an example/ }));
    expect(container.querySelector(".teaser")).toHaveAttribute("data-stage", "example");
    expect(screen.getAllByRole("slider").map((s) => Number((s as HTMLInputElement).value))).toEqual(FACTORS.map((f) => BASELINE[f.id]));
  });

  it("sends the call-out's one button to the contact page", () => {
    view();
    const link = within(screen.getByRole("region", { name: tool.callout })).getByRole("link", { name: new RegExp(box.talkLink) });
    expect(link).toHaveAttribute("href", ROUTES.contact);
  });

  it("shows the pitch under the tool only when there is one", () => {
    const { container, unmount } = view({ tool: { ...tool, pitch: "" } });
    expect(container.querySelector(".teaser-pitch")).not.toBeInTheDocument();
    unmount();
    view({ tool: { ...tool, pitch: "A line of pitch." } });
    expect(screen.getByText("A line of pitch.")).toHaveClass("teaser-pitch");
  });

  it("does not call the sample team's figures a TeamQ score, or validated", async () => {
    media.matches.add("(prefers-reduced-motion: reduce)");
    const { container } = view();
    expect(container.textContent).not.toMatch(/TeamQ score/i);
    expect(container.textContent).not.toMatch(/validated/i);
    await userEvent.click(screen.getByRole("button", { name: /Generate an example/ }));
    expect(container.textContent).not.toMatch(/TeamQ score/i);
    expect(container.textContent).not.toMatch(/validated/i);
  });
});
