import "../css";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CareersNote } from "@/components/careers/CareersNote";
import { DEFAULTS } from "@/lib/content/defaults";
import { call, deferred, json, stubFetch } from "../helpers";

const words = DEFAULTS.careers.note;
const f = DEFAULTS.global.forms;

const name = () => screen.getByRole("textbox", { name: words.nameLabel });
const email = () => screen.getByRole("textbox", { name: words.emailLabel });
const message = () => screen.getByRole("textbox", { name: words.messageLabel });
const button = () => screen.getByRole("button", { name: new RegExp(words.button) });

async function fill(user: ReturnType<typeof userEvent.setup>) {
  await user.type(name(), "Ada Lovelace");
  await user.type(email(), "ada@example.com");
  await user.type(message(), "I would like to help.");
}

beforeEach(() => {
  window.sessionStorage.clear();
});

describe("CareersNote", () => {
  it("renders a name, an email and a few lines, all required, and no upload", () => {
    const { container } = render(<CareersNote words={words} />);
    expect(name()).toBeRequired();
    expect(email()).toHaveAttribute("type", "email");
    expect(email()).toBeRequired();
    expect(message().tagName).toBe("TEXTAREA");
    expect(message()).toBeRequired();
    expect(container.querySelector('input[type="file"]')).not.toBeInTheDocument();
    expect(screen.queryByText(f.optional)).not.toBeInTheDocument();
    expect(button()).toBeEnabled();
  });

  it("names every missing field and posts nothing", async () => {
    const fetchMock = stubFetch(() => json({ ok: true }));
    const user = userEvent.setup();
    render(<CareersNote words={words} />);
    await user.click(button());
    expect(screen.getAllByRole("alert").map((a) => a.textContent)).toEqual([f.nameRequired, f.emailRequired, f.messageRequired]);
    expect(name()).toHaveAccessibleDescription(f.nameRequired);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses an email that is not shaped like one", async () => {
    const fetchMock = stubFetch(() => json({ ok: true }));
    const user = userEvent.setup();
    render(<CareersNote words={words} />);
    await user.type(name(), "Ada");
    await user.type(email(), "ada at example");
    await user.type(message(), "Hello");
    await user.click(button());
    expect(screen.getByRole("alert")).toHaveTextContent(f.emailShape);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("treats a field of spaces as empty", async () => {
    const user = userEvent.setup();
    render(<CareersNote words={words} />);
    await user.type(name(), "   ");
    await user.type(email(), "ada@example.com");
    await user.type(message(), "Hello");
    await user.click(button());
    expect(screen.getByRole("alert")).toHaveTextContent(f.nameRequired);
  });

  it("posts flow careers to /api/lead and swaps to the thanks, with the focus on it", async () => {
    const fetchMock = stubFetch(() => json({ ok: true }));
    const user = userEvent.setup();
    render(<CareersNote words={words} />);
    await fill(user);
    await user.click(button());

    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent(words.thanks);
    expect(status).toHaveFocus();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();

    const { url, method, body } = call(fetchMock);
    expect(url).toBe("/api/lead");
    expect(method).toBe("POST");
    expect(body).toEqual({ name: "Ada Lovelace", email: "ada@example.com", message: "I would like to help.", flow: "careers" });
  });

  it("disables the button and says it is sending while the post is out", async () => {
    const answer = deferred<Response>();
    stubFetch(() => answer.promise);
    const user = userEvent.setup();
    render(<CareersNote words={words} />);
    await fill(user);
    await user.click(button());
    expect(screen.getByRole("button", { name: new RegExp(f.sending) })).toBeDisabled();
    answer.resolve(json({ ok: true }));
    await screen.findByRole("status");
  });

  it.each([
    ["the route refuses", () => json({ ok: false }, 400)],
    ["the network fails", () => Promise.reject(new Error("offline"))],
  ])("keeps the note and says it did not go through when %s", async (_name, answer) => {
    vi.stubGlobal("fetch", vi.fn(answer));
    const user = userEvent.setup();
    render(<CareersNote words={words} />);
    await fill(user);
    await user.click(button());
    expect(await screen.findByRole("alert")).toHaveTextContent(`${f.failed}.`);
    expect(name()).toHaveValue("Ada Lovelace");
    expect(message()).toHaveValue("I would like to help.");
    expect(button()).toBeEnabled();
  });
});
