import "../css";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { StartEmail } from "@/components/start/StartEmail";
import { DEFAULTS } from "@/lib/content/defaults";
import { fill } from "@/lib/content/shared";
import { PLATFORM_HANDOFF, ROUTES } from "@/lib/site";
import { nav } from "../../setup/dom";
import { call, deferred, json, stubFetch, stubGtag } from "../helpers";

const c = DEFAULTS.start.form;
const f = DEFAULTS.global.forms;

const email = () => screen.getByRole("textbox", { name: c.label });
const button = () => screen.getByRole("button", { name: new RegExp(c.button) });

beforeEach(() => {
  window.sessionStorage.clear();
});

describe("StartEmail: what renders", () => {
  it("renders one labelled email box and its button", () => {
    render(<StartEmail c={c} />);
    expect(email()).toHaveAttribute("type", "email");
    expect(email()).toHaveAttribute("placeholder", c.placeholder);
    expect(email()).toBeRequired();
    expect(screen.getAllByRole("textbox")).toHaveLength(1);
    expect(button()).toHaveAttribute("type", "submit");
  });

  it("offers to talk first, with a link to the contact page", () => {
    render(<StartEmail c={c} />);
    expect(screen.getByText(c.talk, { exact: false })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: c.talkLink })).toHaveAttribute("href", ROUTES.contact);
  });

  it("leaves the talk line out where talking is beside it", () => {
    render(<StartEmail c={c} talk={false} />);
    expect(screen.queryByRole("link", { name: c.talkLink })).not.toBeInTheDocument();
  });
});

describe("StartEmail: validation", () => {
  it("asks for a work email when the box is empty, and posts nothing", async () => {
    const fetchMock = stubFetch(() => json({ ok: true }));
    const user = userEvent.setup();
    render(<StartEmail c={c} />);
    await user.click(button());
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent(f.workEmailRequired);
    expect(email()).toBeInvalid();
    expect(email()).toHaveAccessibleDescription(f.workEmailRequired);
    expect(email()).toHaveFocus();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses an address that is not shaped like one", async () => {
    const fetchMock = stubFetch(() => json({ ok: true }));
    const user = userEvent.setup();
    render(<StartEmail c={c} />);
    await user.type(email(), "ada@example{Enter}");
    expect(screen.getByRole("alert")).toHaveTextContent(f.emailShape);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("clears the error once the address is good", async () => {
    stubFetch(() => json({ ok: true }));
    const user = userEvent.setup();
    render(<StartEmail c={c} />);
    await user.click(button());
    expect(screen.getByRole("alert")).toBeInTheDocument();
    await user.type(email(), "ada@example.com{Enter}");
    await screen.findByRole("status");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

describe("StartEmail: submit", () => {
  it("posts flow start with the LeadQ intent and thanks the person at their address", async () => {
    const gtag = stubGtag();
    const fetchMock = stubFetch(() => json({ ok: true }));
    const user = userEvent.setup();
    render(<StartEmail c={c} />);
    await user.type(email(), "  ada@example.com ");
    await user.click(button());

    const status = await screen.findByRole("status");
    expect(screen.getByRole("heading", { level: 2, name: c.thanksTitle })).toBeInTheDocument();
    expect(status).toHaveTextContent(fill(c.thanksText, { email: "ada@example.com" }));
    expect(status).toHaveFocus();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const { url, method, body } = call(fetchMock);
    expect(url).toBe("/api/lead");
    expect(method).toBe("POST");
    expect(body).toEqual({ email: "ada@example.com", intent: "leadq", flow: "start" });
    expect(gtag).toHaveBeenCalledWith("event", "start_submit", { intent: "leadq" });
    expect(gtag).toHaveBeenCalledWith("event", "lead_submit", { flow: "start" });
  });

  it("tags the lead TeamQ when the door says so: ?door=teamq", async () => {
    nav.search = "door=teamq";
    const fetchMock = stubFetch(() => json({ ok: true }));
    const user = userEvent.setup();
    render(<StartEmail c={c} />);
    await user.type(email(), "ada@example.com{Enter}");
    await screen.findByRole("status");
    expect(call(fetchMock).body).toMatchObject({ intent: "teamq" });
  });

  it("lets the page's own intent win over the query string", async () => {
    nav.search = "door=teamq";
    const fetchMock = stubFetch(() => json({ ok: true }));
    const user = userEvent.setup();
    render(<StartEmail c={c} intent="leadq" />);
    await user.type(email(), "ada@example.com{Enter}");
    await screen.findByRole("status");
    expect(call(fetchMock).body).toMatchObject({ intent: "leadq" });
  });

  it("disables the button and says it is sending while the post is out", async () => {
    const answer = deferred<Response>();
    stubFetch(() => answer.promise);
    const user = userEvent.setup();
    render(<StartEmail c={c} />);
    await user.type(email(), "ada@example.com{Enter}");
    expect(screen.getByRole("button", { name: new RegExp(f.sending) })).toBeDisabled();
    answer.resolve(json({ ok: true }));
    await screen.findByRole("status");
  });

  it.each([
    ["the route refuses", () => json({ ok: false }, 400)],
    ["the network fails", () => Promise.reject(new Error("offline"))],
  ])("keeps the address and says it did not go through when %s", async (_name, answer) => {
    vi.stubGlobal("fetch", vi.fn(answer));
    const user = userEvent.setup();
    render(<StartEmail c={c} />);
    await user.type(email(), "ada@example.com{Enter}");
    expect(await screen.findByRole("alert")).toHaveTextContent(f.failed);
    expect(email()).toHaveValue("ada@example.com");
    expect(button()).toBeEnabled();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("stays on the site while there is no platform to hand off to", async () => {
    const submit = vi.spyOn(HTMLFormElement.prototype, "submit").mockImplementation(() => {});
    stubFetch(() => json({ ok: true }));
    const user = userEvent.setup();
    render(<StartEmail c={c} />);
    await user.type(email(), "ada@example.com{Enter}");
    await screen.findByRole("status");
    expect(submit).not.toHaveBeenCalled();
  });
});

describe("StartEmail: the hand-off, once the platform has an address", () => {
  const PLATFORM = "https://platform.example.test";

  /** the component as it loads with NEXT_PUBLIC_PLATFORM_URL set */
  async function withPlatform() {
    process.env.NEXT_PUBLIC_PLATFORM_URL = `${PLATFORM}/`;
    vi.resetModules();
    return (await import("@/components/start/StartEmail")).StartEmail;
  }

  /** the form the hand-off leaves by, caught instead of sent */
  function catchForm() {
    const sent: { action: string; method: string; fields: Record<string, string> }[] = [];
    vi.spyOn(HTMLFormElement.prototype, "submit").mockImplementation(function (this: HTMLFormElement) {
      sent.push({
        action: this.action,
        method: this.method,
        fields: Object.fromEntries(Array.from(this.querySelectorAll<HTMLInputElement>('input[type="hidden"]')).map((i) => [i.name, i.value])),
      });
    });
    return sent;
  }

  it("posts the lead first, then leaves by a form POST with the address in the body, never in the URL", async () => {
    const Start = await withPlatform();
    nav.search = "utm_source=newsletter&utm_campaign=launch&ref=x";
    const sent = catchForm();
    const fetchMock = stubFetch(() => json({ ok: true }));
    const user = userEvent.setup();
    render(<Start c={c} intent="teamq" />);
    await user.type(email(), "ada@example.com{Enter}");
    await vi.waitFor(() => expect(sent).toHaveLength(1));

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(call(fetchMock).body).toMatchObject({ email: "ada@example.com", intent: "teamq", flow: "start" });
    expect(sent[0].action).toBe(`${PLATFORM}${PLATFORM_HANDOFF.path}`);
    expect(sent[0].action).not.toContain("ada");
    expect(sent[0].method).toBe("post");
    expect(sent[0].fields).toEqual({
      [PLATFORM_HANDOFF.fields.email]: "ada@example.com",
      [PLATFORM_HANDOFF.fields.intent]: "teamq",
      utm_source: "newsletter",
      utm_campaign: "launch",
    });
  });

  it("still hands off when the lead post fails", async () => {
    const Start = await withPlatform();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const sent = catchForm();
    stubFetch(() => json({ ok: false }, 500));
    const user = userEvent.setup();
    render(<Start c={c} />);
    await user.type(email(), "ada@example.com{Enter}");
    await vi.waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0].fields).toMatchObject({ [PLATFORM_HANDOFF.fields.email]: "ada@example.com", [PLATFORM_HANDOFF.fields.intent]: "leadq" });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("failed"));
  });

  it("does not hold the person more than two seconds for a slow lead post", async () => {
    const Start = await withPlatform();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const sent = catchForm();
    const answer = deferred<Response>();
    stubFetch(() => answer.promise);
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<Start c={c} />);
    await user.type(email(), "ada@example.com{Enter}");
    await vi.advanceTimersByTimeAsync(1900);
    expect(sent).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(200);
    expect(sent).toHaveLength(1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("still pending"));
    answer.resolve(json({ ok: true }));
    await vi.advanceTimersByTimeAsync(0);
  });

  it("does not hand off an address that fails the check", async () => {
    const Start = await withPlatform();
    const sent = catchForm();
    const fetchMock = stubFetch(() => json({ ok: true }));
    const user = userEvent.setup();
    render(<Start c={c} />);
    await user.type(email(), "nope{Enter}");
    expect(screen.getByRole("alert")).toHaveTextContent(f.emailShape);
    expect(sent).toHaveLength(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
