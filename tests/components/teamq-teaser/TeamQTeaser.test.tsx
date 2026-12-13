import "../css";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EMPTY_VALUES, TeamQAsk, TeamQTeaser, type Answer } from "@/components/teamq-teaser/TeamQTeaser";
import { TeaserValues } from "@/components/teamq-teaser/TeaserValues";
import { BASELINE, FACTORS, GROUP_LABELS, LIFESTYLE_HINTS, OPTIMIZER_MOVES, TEAM_SIZE } from "@/components/teamq-teaser/model";
import { DEFAULTS } from "@/lib/content/defaults";
import { PERSONAL_DOMAINS } from "@/lib/lead";
import { ROUTES } from "@/lib/site";
import { mhqBand } from "@/lib/tokens";
import { media } from "../../setup/dom";
import { call, deferred, json, stubFetch, stubGtag } from "../helpers";

const f = DEFAULTS.global.forms;
// Made-up scores: the page passes what the server's model returns, and
// each test says what /api/teaser answers.
const baseline = { mhq: 61.2, days: 16.4 };
const moved = [FACTORS[0], FACTORS[7], FACTORS[8]];
const answer: Answer = {
  mhq: 68.9,
  days: 17.5,
  values: { ...BASELINE, ...Object.fromEntries(moved.map((m) => [m.id, m.max])) },
  levers: moved.map((m) => ({ id: m.id, label: m.label, value: m.max })),
};
const first = FACTORS[0];
const environment = FACTORS.filter((x) => x.group === "environment");
const lifestyle = FACTORS.filter((x) => x.group === "lifestyle");

const slider = (label: string) => screen.getByRole("slider", { name: label }) as HTMLInputElement;
const set = (label: string, value: number) => fireEvent.change(slider(label), { target: { value: String(value) } });
const days = () => document.querySelector(".teaser-days")?.textContent;
const deltas = () => Array.from(document.querySelectorAll(".teaser-delta")).map((d) => d.textContent);
const readout = () => document.querySelector(".teaser-readout") as HTMLElement;
const scored = (mhq: number, d: number) => json({ ok: true, mhq, days: d });
/** long enough for the 120 ms the tool waits after a move */
const settle = () => new Promise((r) => setTimeout(r, 200));

beforeEach(() => {
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/");
});

describe("TeamQTeaser: what renders", () => {
  it("renders a labelled slider for each of the eleven factors, at the baseline, on its scale", () => {
    render(<TeamQTeaser baseline={baseline} answer={answer} />);
    expect(screen.getAllByRole("slider")).toHaveLength(FACTORS.length);
    for (const x of FACTORS) {
      const s = slider(x.label);
      expect(s).toHaveAttribute("id", `teaser-${x.id}`);
      expect(Number(s.value)).toBe(BASELINE[x.id]);
      expect([s.min, s.max, s.step]).toEqual([String(x.min), String(x.max), String(x.step)]);
    }
  });

  it("groups the sliders under the two headings", () => {
    render(<TeamQTeaser baseline={baseline} answer={answer} />);
    expect(within(screen.getByRole("group", { name: GROUP_LABELS.environment })).getAllByRole("slider")).toHaveLength(environment.length);
    expect(within(screen.getByRole("group", { name: GROUP_LABELS.lifestyle })).getAllByRole("slider")).toHaveLength(lifestyle.length);
  });

  it("describes each lifestyle slider by its reading aid, and prints each slider's value beside it", () => {
    render(<TeamQTeaser baseline={baseline} answer={answer} />);
    for (const x of lifestyle) expect(slider(x.label)).toHaveAccessibleDescription(LIFESTYLE_HINTS[x.id]);
    expect(slider(first.label)).not.toHaveAttribute("aria-describedby");
    const output = document.querySelector(`output[for="teaser-${first.id}"]`);
    expect(output?.textContent).toBe(String(BASELINE[first.id]));
  });

  it("shows the baseline it is given, with no change, in a polite live region", () => {
    render(<TeamQTeaser baseline={baseline} answer={answer} />);
    expect(days()).toBe(baseline.days.toFixed(1));
    expect(document.querySelector(".gauge-value")?.textContent).toBe(baseline.mhq.toFixed(1));
    expect(deltas()).toEqual(["no change", "no change"]);
    expect(readout()).toHaveAttribute("aria-live", "polite");
    expect(readout()).toHaveAttribute("aria-atomic", "true");
    expect(readout()).toHaveAttribute("data-stale", "false");
  });

  it("says who the team is", () => {
    render(<TeamQTeaser baseline={baseline} answer={answer} />);
    expect(document.querySelector(".teaser-team")?.textContent).toBe(
      `A team of ${TEAM_SIZE}, as they are today. ${baseline.days.toFixed(1)} productive days a month. Capacity to perform ${baseline.mhq.toFixed(1)}, ${mhqBand(baseline.mhq).name}.`,
    );
  });

  it("asks the server for nothing while the sliders sit at the baseline", async () => {
    const fetchMock = stubFetch(() => scored(0, 0));
    render(<TeamQTeaser baseline={baseline} answer={answer} />);
    await settle();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Reset" })).toBeDisabled();
  });

  it("does not call the figures a TeamQ score, or validated", () => {
    const { container } = render(<TeamQTeaser baseline={baseline} answer={answer} />);
    expect(container.textContent).not.toMatch(/TeamQ score/i);
    expect(container.textContent).not.toMatch(/validated/i);
  });
});

describe("TeamQTeaser: moving a factor", () => {
  it("posts the new setting to /api/teaser and shows the score that comes back, with the change", async () => {
    const fetchMock = stubFetch(() => scored(64.7, 16.9));
    render(<TeamQTeaser baseline={baseline} answer={answer} />);
    set(first.label, 8);
    expect(Number(slider(first.label).value)).toBe(8);
    expect(document.querySelector(`output[for="teaser-${first.id}"]`)?.textContent).toBe("8");
    expect(readout()).toHaveAttribute("data-stale", "true");

    await waitFor(() => expect(days()).toBe("16.9"));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const { url, method, body, init } = call(fetchMock);
    expect(url).toBe("/api/teaser");
    expect(method).toBe("POST");
    expect(init.headers).toEqual({ "content-type": "application/json" });
    expect(body).toEqual({ values: { ...BASELINE, [first.id]: 8 } });
    expect(document.querySelector(".gauge-value")?.textContent).toBe("64.7");
    expect(deltas()).toEqual(["+0.5 days", "+3.5"]);
    expect(readout()).toHaveAttribute("data-stale", "false");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("says a fall as a fall, and a change under 0.05 as no change", async () => {
    stubFetch(() => scored(baseline.mhq + 0.04, baseline.days - 1.2));
    render(<TeamQTeaser baseline={baseline} answer={answer} />);
    set(first.label, 2);
    await waitFor(() => expect(deltas()).toEqual(["−1.2 days", "no change"]));
  });

  it("waits for the slider to settle: a drag through several values posts the last one only", async () => {
    const fetchMock = stubFetch(() => scored(64.7, 16.9));
    render(<TeamQTeaser baseline={baseline} answer={answer} />);
    set(first.label, 6);
    set(first.label, 7);
    set(first.label, 8);
    await waitFor(() => expect(days()).toBe("16.9"));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(call(fetchMock).body).toEqual({ values: { ...BASELINE, [first.id]: 8 } });
  });

  it("keeps the last figures and says so when the score cannot be had", async () => {
    stubFetch(() => json({ ok: false }, 500));
    render(<TeamQTeaser baseline={baseline} answer={answer} />);
    set(first.label, 8);
    expect(await screen.findByRole("alert")).toHaveTextContent("That change could not be scored. These are the last figures we have.");
    expect(days()).toBe(baseline.days.toFixed(1));
    expect(readout()).toHaveAttribute("data-stale", "false");
  });

  it("says the same when the network fails, and clears it on the next score", async () => {
    const fetchMock = vi.fn<(...args: Parameters<typeof fetch>) => Promise<Response>>(() => Promise.reject(new Error("offline")));
    vi.stubGlobal("fetch", fetchMock);
    render(<TeamQTeaser baseline={baseline} answer={answer} />);
    set(first.label, 8);
    await screen.findByRole("alert");
    fetchMock.mockImplementation(() => Promise.resolve(scored(64.7, 16.9)));
    set(first.label, 9);
    await waitFor(() => expect(days()).toBe("16.9"));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("goes back to the baseline's figures, without asking, when the sliders are put back", async () => {
    const fetchMock = stubFetch(() => scored(64.7, 16.9));
    render(<TeamQTeaser baseline={baseline} answer={answer} />);
    set(first.label, 8);
    await waitFor(() => expect(days()).toBe("16.9"));
    set(first.label, BASELINE[first.id]);
    expect(days()).toBe(baseline.days.toFixed(1));
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("resets every slider to the baseline", async () => {
    stubFetch(() => scored(64.7, 16.9));
    render(<TeamQTeaser baseline={baseline} answer={answer} />);
    set(first.label, 8);
    set(lifestyle[0].label, 9);
    const reset = screen.getByRole("button", { name: "Reset" });
    expect(reset).toBeEnabled();
    await userEvent.click(reset);
    expect(screen.getAllByRole("slider").map((s) => Number((s as HTMLInputElement).value))).toEqual(FACTORS.map((x) => BASELINE[x.id]));
    expect(reset).toBeDisabled();
    expect(deltas()).toEqual(["no change", "no change"]);
  });

  it("counts the first move, naming the factor, and no move after it", () => {
    stubFetch(() => scored(64.7, 16.9));
    const gtag = stubGtag();
    render(<TeamQTeaser baseline={baseline} answer={answer} />);
    set(lifestyle[0].label, 9);
    set(first.label, 8);
    set(first.label, 7);
    expect(gtag).toHaveBeenCalledTimes(1);
    expect(gtag).toHaveBeenCalledWith("event", "teaser_interact", { factor: lifestyle[0].id });
  });
});

describe("TeamQTeaser: the model's best moves", () => {
  it("puts the sliders where the model put them, posts that setting, and says which moves they were", async () => {
    const fetchMock = stubFetch(() => scored(answer.mhq, answer.days));
    render(<TeamQTeaser baseline={baseline} answer={answer} />);
    const button = screen.getByRole("button", { name: /Show me the optimized/ });
    expect(button).toBeEnabled();
    expect(document.querySelector(".teaser-moves")).not.toBeInTheDocument();
    await userEvent.click(button);

    expect(screen.getAllByRole("slider").map((s) => Number((s as HTMLInputElement).value))).toEqual(FACTORS.map((x) => answer.values[x.id]));
    expect(button).toBeDisabled();
    const moves = document.querySelector(".teaser-moves") as HTMLElement;
    expect(moves.textContent?.replace(/\s+/g, " ")).toBe(
      `The model’s best ${OPTIMIZER_MOVES} moves for this team: ${moved[0].label} to ${moved[0].max}, ${moved[1].label} to ${moved[1].max} and ${moved[2].label} to ${moved[2].max}. Applied above; keep moving things, or Reset.`,
    );
    expect(moves).toHaveFocus();

    await waitFor(() => expect(days()).toBe(answer.days.toFixed(1)));
    expect(call(fetchMock).body).toEqual({ values: answer.values });
    expect(deltas()).toEqual([`+${(answer.days - baseline.days).toFixed(1)} days`, `+${(answer.mhq - baseline.mhq).toFixed(1)}`]);
  });

  it("offers the moves again once a slider has left them", async () => {
    stubFetch(() => scored(answer.mhq, answer.days));
    render(<TeamQTeaser baseline={baseline} answer={answer} />);
    const button = screen.getByRole("button", { name: /Show me the optimized/ });
    await userEvent.click(button);
    set(moved[0].label, 3);
    expect(button).toBeEnabled();
  });
});

describe("TeamQTeaser staged, as on the home", () => {
  const staged = () => render(<TeaserValues initial={EMPTY_VALUES}><TeamQTeaser baseline={baseline} answer={answer} staged /></TeaserValues>);
  const stage = () => document.querySelector(".teaser")?.getAttribute("data-stage");
  const values = () => Array.from(document.querySelectorAll<HTMLInputElement>("input[type=range]")).map((s) => Number(s.value));

  it("starts empty: every slider at its floor and out of reach, no figures, one button", async () => {
    const fetchMock = stubFetch(() => scored(0, 0));
    staged();
    expect(stage()).toBe("empty");
    expect(values()).toEqual(FACTORS.map((x) => x.min));
    expect(EMPTY_VALUES).toEqual(Object.fromEntries(FACTORS.map((x) => [x.id, x.min])));
    expect(document.querySelector(".teaser-fold")).toHaveAttribute("aria-hidden", "true");
    for (const group of Array.from(document.querySelectorAll("fieldset"))) expect(group).toBeDisabled();
    expect(days()).not.toMatch(/\d/);
    expect(deltas()).toEqual(["of 22 working days"]);
    expect(document.querySelector(".gauge-value")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Generate an example/ })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Reset" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Show me the optimized/ })).not.toBeInTheDocument();
    await settle();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("under reduced motion, puts the sample team in at once on the first button", async () => {
    media.matches.add("(prefers-reduced-motion: reduce)");
    const fetchMock = stubFetch(() => scored(0, 0));
    staged();
    await userEvent.click(screen.getByRole("button", { name: /Generate an example/ }));
    expect(stage()).toBe("example");
    expect(values()).toEqual(FACTORS.map((x) => BASELINE[x.id]));
    expect(document.querySelector(".teaser-fold")).not.toHaveAttribute("aria-hidden");
    for (const group of Array.from(document.querySelectorAll("fieldset"))) expect(group).toBeEnabled();
    expect(days()).toBe(baseline.days.toFixed(1));
    expect(deltas()).toEqual(["no change", "no change"]);
    expect(screen.queryByRole("button", { name: /Generate an example/ })).not.toBeInTheDocument();
    await settle();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("then puts the model's answer in on the second button, and scores it", async () => {
    media.matches.add("(prefers-reduced-motion: reduce)");
    const fetchMock = stubFetch(() => scored(answer.mhq, answer.days));
    staged();
    await userEvent.click(screen.getByRole("button", { name: /Generate an example/ }));
    await userEvent.click(screen.getByRole("button", { name: /Show optimized results/ }));
    expect(stage()).toBe("optimized");
    expect(values()).toEqual(FACTORS.map((x) => answer.values[x.id]));
    expect(screen.queryByRole("button", { name: /Show optimized results/ })).not.toBeInTheDocument();
    await waitFor(() => expect(days()).toBe(answer.days.toFixed(1)));
    expect(call(fetchMock).url).toBe("/api/teaser");
    expect(call(fetchMock).body).toEqual({ values: answer.values });
  });

  it("with motion, glides the sliders in and holds the button until they land", async () => {
    stubFetch(() => scored(0, 0));
    staged();
    const button = screen.getByRole("button", { name: /Generate an example/ });
    await userEvent.click(button);
    expect(button).toBeDisabled();
    expect(stage()).toBe("empty");
    await waitFor(() => expect(stage()).toBe("example"), { timeout: 3000 });
    expect(values()).toEqual(FACTORS.map((x) => BASELINE[x.id]));
    expect(screen.getByRole("button", { name: /Show optimized results/ })).toBeEnabled();
  });

  it("lets the visitor move a factor once the example is in", async () => {
    media.matches.add("(prefers-reduced-motion: reduce)");
    const fetchMock = stubFetch(() => scored(64.7, 16.9));
    staged();
    await userEvent.click(screen.getByRole("button", { name: /Generate an example/ }));
    set(first.label, 8);
    await waitFor(() => expect(days()).toBe("16.9"));
    expect(call(fetchMock).body).toEqual({ values: { ...BASELINE, [first.id]: 8 } });
  });
});

describe("TeamQAsk", () => {
  const email = () => screen.getByRole("textbox", { name: f.workEmail });
  const go = () => screen.getByRole("button", { name: new RegExp(`^${f.cont}`) });
  const stepLine = (n: number) => f.step.replace("{n}", String(n));
  const box = (label: string) => screen.getByRole("textbox", { name: new RegExp(`^${label}`) });

  /** through step 1 with this address */
  async function start(user: ReturnType<typeof userEvent.setup>, address = "jane.doe@acme-corp.com") {
    await user.type(email(), address);
    await user.click(go());
  }

  it("opens on step 1 of 3: the title, the work email, required, and Continue", () => {
    render(<TeamQAsk />);
    expect(screen.getByRole("region", { name: DEFAULTS.teamq.ask.title })).toHaveAttribute("id", "ask");
    expect(screen.getByText(stepLine(1))).toHaveAttribute("aria-live", "polite");
    expect(email()).toBeRequired();
    expect(email()).toHaveAttribute("type", "email");
    expect(go()).toHaveAttribute("type", "submit");
  });

  it("uses the words it is given", () => {
    render(<TeamQAsk words={{ title: "Another title", thanksTitle: "Thanks", thanksText: "Soon." }} />);
    expect(screen.getByRole("region", { name: "Another title" })).toBeInTheDocument();
  });

  it("asks for the email when there is none, and posts nothing", async () => {
    const fetchMock = stubFetch(() => json({ ok: true }));
    const user = userEvent.setup();
    render(<TeamQAsk />);
    await user.click(go());
    expect(screen.getByText(f.emailRequired)).toBeInTheDocument();
    expect(email()).toHaveAccessibleDescription(f.emailRequired);
    expect(email()).toBeInvalid();
    expect(email()).toHaveFocus();
    expect(screen.getByText(stepLine(1))).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("asks for an address shaped like one", async () => {
    const fetchMock = stubFetch(() => json({ ok: true }));
    const user = userEvent.setup();
    render(<TeamQAsk />);
    await user.type(email(), "jane at acme{Enter}");
    expect(screen.getByText(f.emailShape)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("posts the email the moment it is given, with the slider state, and moves to step 2", async () => {
    const fetchMock = stubFetch(() => json({ ok: true }));
    const user = userEvent.setup();
    render(<TeamQAsk />);
    await start(user, "  jane.doe@acme-corp.com ");
    expect(screen.getByText(stepLine(2))).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const { url, method, body, init } = call(fetchMock);
    expect(url).toBe("/api/lead");
    expect(method).toBe("POST");
    expect(init.headers).toEqual({ "content-type": "application/json" });
    expect(body).toEqual({ email: "jane.doe@acme-corp.com", answers: BASELINE, stage: "email", flow: "teaser" });
  });

  it("moves on even when that early post fails: the visitor never sees it", async () => {
    const user = userEvent.setup();
    render(<TeamQAsk />);
    await start(user);
    expect(screen.getByText(stepLine(2))).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("offers the name from the address, with the focus in it, and the role and phone as optional", async () => {
    stubFetch(() => json({ ok: true }));
    const user = userEvent.setup();
    render(<TeamQAsk />);
    await start(user);
    expect(box(f.name)).toHaveValue("Jane Doe");
    expect(box(f.name)).toHaveFocus();
    expect(box(f.name)).toBeRequired();
    expect(box(f.role)).not.toBeRequired();
    expect(box(f.role)).toHaveAttribute("placeholder", f.rolePlaceholder);
    expect(box(f.phone)).toHaveAttribute("type", "tel");
    expect((box(f.role) as HTMLInputElement).labels?.[0]?.textContent).toContain(f.optional);
    expect((box(f.name) as HTMLInputElement).labels?.[0]?.textContent).not.toContain(f.optional);
  });

  it("offers no name for a desk's mailbox, and asks for one", async () => {
    stubFetch(() => json({ ok: true }));
    const user = userEvent.setup();
    render(<TeamQAsk />);
    await start(user, "info@acme-corp.com");
    expect(box(f.name)).toHaveValue("");
    await user.click(go());
    expect(screen.getByText(f.nameRequired)).toBeInTheDocument();
    expect(box(f.name)).toHaveFocus();
    expect(screen.getByText(stepLine(2))).toBeInTheDocument();
  });

  it("goes back to change the email, and keeps it", async () => {
    stubFetch(() => json({ ok: true }));
    const user = userEvent.setup();
    render(<TeamQAsk />);
    await start(user);
    await user.click(screen.getByRole("button", { name: f.change }));
    expect(screen.getByText(stepLine(1))).toBeInTheDocument();
    expect(email()).toHaveValue("jane.doe@acme-corp.com");
  });

  it("offers the company from a work address's domain, and none from a personal one", async () => {
    stubFetch(() => json({ ok: true }));
    const user = userEvent.setup();
    const { unmount } = render(<TeamQAsk />);
    await start(user);
    await user.click(go());
    expect(screen.getByText(stepLine(3))).toBeInTheDocument();
    expect(box(f.company)).toHaveValue("Acme Corp");
    expect(box(f.company)).toHaveFocus();
    unmount();

    const personal = [...PERSONAL_DOMAINS][0];
    render(<TeamQAsk />);
    await start(user, `jane.doe@${personal}`);
    await user.click(go());
    expect(box(f.company)).toHaveValue("");
  });

  it("offers the four team sizes", async () => {
    stubFetch(() => json({ ok: true }));
    const user = userEvent.setup();
    render(<TeamQAsk />);
    await start(user);
    await user.click(go());
    const size = screen.getByRole("combobox", { name: f.teamSize }) as HTMLSelectElement;
    expect(Array.from(size.options).map((o) => [o.value, o.textContent])).toEqual([["", f.teamSizeChoose], ["1-10", "1 to 10"], ["11-50", "11 to 50"], ["51-200", "51 to 200"], ["200+", f.teamSizeMax]]);
  });

  it("asks for the company, then the team size, before it sends", async () => {
    const fetchMock = stubFetch(() => json({ ok: true }));
    const user = userEvent.setup();
    render(<TeamQAsk />);
    await start(user, `jane.doe@${[...PERSONAL_DOMAINS][0]}`);
    await user.click(go());
    const send = screen.getByRole("button", { name: new RegExp(`^${f.send}`) });
    await user.click(send);
    expect(screen.getByText(f.companyRequired)).toBeInTheDocument();
    expect(box(f.company)).toHaveFocus();
    await user.type(box(f.company), "Acme");
    await user.click(send);
    expect(screen.getByText(f.teamSizeRequired)).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: f.teamSize })).toHaveFocus();
    expect(screen.queryByText(f.companyRequired)).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  /** through all three steps, everything filled */
  async function finish(user: ReturnType<typeof userEvent.setup>) {
    await start(user);
    await user.type(box(f.role), " Head of People ");
    await user.type(box(f.phone), "+1 555 000 0000");
    await user.click(go());
    await user.selectOptions(screen.getByRole("combobox", { name: f.teamSize }), "11-50");
    await user.type(box(f.hoping), "Less friction.");
    await user.click(screen.getByRole("button", { name: new RegExp(`^${f.send}`) }));
  }

  it("posts everything together at the end, then thanks the visitor", async () => {
    const fetchMock = stubFetch(() => json({ ok: true }));
    const gtag = stubGtag();
    const user = userEvent.setup();
    render(<TeamQAsk />);
    await finish(user);

    const done = await screen.findByRole("status");
    expect(within(done).getByRole("heading", { level: 2, name: DEFAULTS.teamq.ask.thanksTitle })).toBeInTheDocument();
    expect(done).toHaveFocus();
    expect(within(done).getByRole("link", { name: new RegExp(f.bookInstead) })).toHaveAttribute("href", ROUTES.contact);
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const { url, method, body } = call(fetchMock, 1);
    expect(url).toBe("/api/lead");
    expect(method).toBe("POST");
    expect(body).toEqual({
      email: "jane.doe@acme-corp.com",
      name: "Jane Doe",
      role: "Head of People",
      phone: "+1 555 000 0000",
      organization: "Acme Corp",
      teamSize: "11-50",
      change: "Less friction.",
      answers: BASELINE,
      stage: "complete",
      flow: "teaser",
    });
    expect(gtag).toHaveBeenCalledWith("event", "lead_submit", { flow: "teaser" });
  });

  it("leaves the optional answers out of the post when they are blank", async () => {
    const fetchMock = stubFetch(() => json({ ok: true }));
    const user = userEvent.setup();
    render(<TeamQAsk />);
    await start(user);
    await user.click(go());
    await user.selectOptions(screen.getByRole("combobox", { name: f.teamSize }), "200+");
    await user.click(screen.getByRole("button", { name: new RegExp(`^${f.send}`) }));
    await screen.findByRole("status");
    expect(call(fetchMock, 1).body).toEqual({ email: "jane.doe@acme-corp.com", name: "Jane Doe", organization: "Acme Corp", teamSize: "200+", answers: BASELINE, stage: "complete", flow: "teaser" });
  });

  it("says it is sending and holds the button while the post is out", async () => {
    const out = deferred<Response>();
    let n = 0;
    stubFetch(() => (n++ === 0 ? json({ ok: true }) : out.promise));
    const user = userEvent.setup();
    render(<TeamQAsk />);
    await finish(user);
    expect(screen.getByRole("button", { name: new RegExp(`^${f.sending}`) })).toBeDisabled();
    await act(async () => { out.resolve(json({ ok: true })); });
    await screen.findByRole("status");
  });

  it("keeps the form and what was typed, and says the details were not sent, when the post fails", async () => {
    let n = 0;
    stubFetch(() => (n++ === 0 ? json({ ok: true }) : json({ ok: false }, 500)));
    const gtag = stubGtag();
    const user = userEvent.setup();
    render(<TeamQAsk />);
    await finish(user);
    expect(await screen.findByRole("alert")).toHaveTextContent(f.failedDetails);
    expect(box(f.company)).toHaveValue("Acme Corp");
    expect(box(f.hoping)).toHaveValue("Less friction.");
    expect(screen.getByRole("button", { name: new RegExp(`^${f.send}`) })).toBeEnabled();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(gtag).not.toHaveBeenCalledWith("event", "lead_submit", expect.anything());
  });

  it("posts the settings the visitor tried in the tool beside it", async () => {
    const fetchMock = stubFetch((input) => (String(input) === "/api/teaser" ? scored(64.7, 16.9) : json({ ok: true })));
    const user = userEvent.setup();
    render(<TeaserValues><TeamQAsk /><TeamQTeaser baseline={baseline} answer={answer} /></TeaserValues>);
    set(first.label, 8);
    await waitFor(() => expect(days()).toBe("16.9"));
    await start(user);
    const lead = fetchMock.mock.calls.findIndex(([input]) => String(input) === "/api/lead");
    expect(call(fetchMock, lead).body).toMatchObject({ answers: { ...BASELINE, [first.id]: 8 }, stage: "email" });
  });

  it("carries the campaign the visitor landed with", async () => {
    window.history.replaceState(null, "", "/teamq?utm_source=newsletter&utm_campaign=launch");
    const fetchMock = stubFetch(() => json({ ok: true }));
    const user = userEvent.setup();
    render(<TeamQAsk />);
    await start(user);
    expect(call(fetchMock).body).toMatchObject({ source: "newsletter", campaign: "launch" });
  });

  it("posts the honeypot when a bot fills it", async () => {
    const fetchMock = stubFetch(() => json({ ok: true }));
    const user = userEvent.setup();
    const { container } = render(<TeamQAsk />);
    fireEvent.change(container.querySelector('[name="company_website"]') as HTMLInputElement, { target: { value: "https://spam.example" } });
    await start(user);
    expect(call(fetchMock).body).toMatchObject({ company_website: "https://spam.example" });
  });

  it("does not call what it offers a TeamQ score, or validated", () => {
    const { container } = render(<TeamQAsk />);
    expect(container.textContent).not.toMatch(/TeamQ score/i);
    expect(container.textContent).not.toMatch(/validated/i);
  });
});
