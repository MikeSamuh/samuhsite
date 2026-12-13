import "../css";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ContactForm } from "@/components/contact/ContactForm";
import { GlobalWordsProvider } from "@/components/site/GlobalWords";
import { DEFAULTS } from "@/lib/content/defaults";
import { call, deferred, json, stubFetch } from "../helpers";

const c = DEFAULTS.contact.form;
const f = DEFAULTS.global.forms;
const guided = c.interests[0];

const name = () => screen.getByRole("textbox", { name: c.name });
const email = () => screen.getByRole("textbox", { name: c.email });
const phone = () => screen.getByRole("textbox", { name: c.phone });
const interest = () => screen.getByRole("combobox", { name: c.interestedIn });
const consent = () => screen.getByRole("checkbox", { name: c.consent });
const button = () => screen.getByRole("button", { name: c.button });

/** fills everything the form needs to send */
async function fill(user: ReturnType<typeof userEvent.setup>) {
  await user.type(name(), "Ada Lovelace");
  await user.selectOptions(interest(), guided.label);
  await user.type(email(), "ada@example.com");
  await user.click(consent());
}

beforeEach(() => {
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/contact");
});

afterEach(() => {
  window.history.replaceState(null, "", "/");
});

describe("ContactForm: what renders", () => {
  it("renders the two sentences, each blank labelled, and the call-back button", () => {
    render(<ContactForm c={c} />);
    expect(screen.getByText(c.myName, { exact: false })).toBeInTheDocument();
    expect(screen.getByText(c.myEmail, { exact: false })).toBeInTheDocument();
    expect(name()).toHaveAttribute("placeholder", c.nameHint);
    expect(email()).toHaveAttribute("type", "email");
    expect(email()).toHaveAttribute("placeholder", c.emailHint);
    expect(phone()).toHaveAttribute("type", "tel");
    expect(phone()).toHaveAttribute("placeholder", c.phoneHint);
    expect(screen.getByRole("textbox", { name: new RegExp(c.message) })).toBeInTheDocument();
    expect(button()).toBeEnabled();
    expect(button()).toHaveAttribute("type", "submit");
  });

  it("offers the admin's interests, under a placeholder", () => {
    render(<ContactForm c={c} />);
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([c.choose, ...c.interests.map((i) => i.label)]);
    expect(interest()).toHaveValue("");
  });

  it("requires the name, the interest, the email and the consent box, and leaves the phone optional", () => {
    render(<ContactForm c={c} />);
    expect(name()).toBeRequired();
    expect(interest()).toBeRequired();
    expect(email()).toBeRequired();
    expect(consent()).toBeRequired();
    expect(consent()).not.toBeChecked();
    expect(phone()).not.toBeRequired();
  });

  it("opens the dropdown on what the reader came from: ?interest=<key>", async () => {
    const teamq = c.interests.find((i) => i.key === "teamq");
    window.history.replaceState(null, "", "/contact?interest=teamq");
    render(<ContactForm c={c} />);
    await waitFor(() => expect(interest()).toHaveValue(teamq?.label));
  });

  it("ignores an interest key it does not know", () => {
    window.history.replaceState(null, "", "/contact?interest=nonsense");
    render(<ContactForm c={c} />);
    expect(interest()).toHaveValue("");
  });
});

describe("ContactForm: validation", () => {
  it("names every missing field, posts nothing and puts the focus on the first", async () => {
    const fetchMock = stubFetch(() => json({ ok: true }));
    const user = userEvent.setup();
    render(<ContactForm c={c} />);
    await user.click(button());

    const alerts = screen.getAllByRole("alert").map((a) => a.textContent);
    expect(alerts).toEqual([f.nameRequired, f.interestRequired, f.emailRequired, f.consentRequired]);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(name()).toHaveFocus();
  });

  it("ties each error to its control", async () => {
    const user = userEvent.setup();
    render(<ContactForm c={c} />);
    await user.click(button());
    expect(name()).toBeInvalid();
    expect(name()).toHaveAccessibleDescription(f.nameRequired);
    expect(interest()).toHaveAccessibleDescription(f.interestRequired);
    expect(email()).toHaveAccessibleDescription(f.emailRequired);
    expect(consent()).toHaveAccessibleDescription(f.consentRequired);
    expect(phone()).not.toHaveAttribute("aria-invalid");
  });

  it("refuses an email that is not shaped like one", async () => {
    const fetchMock = stubFetch(() => json({ ok: true }));
    const user = userEvent.setup();
    render(<ContactForm c={c} />);
    await fill(user);
    await user.clear(email());
    await user.type(email(), "ada@example");
    await user.click(button());
    expect(screen.getByRole("alert")).toHaveTextContent(f.emailShape);
    expect(email()).toHaveFocus();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("checks the phone only when one is given", async () => {
    const fetchMock = stubFetch(() => json({ ok: true }));
    const user = userEvent.setup();
    render(<ContactForm c={c} />);
    await fill(user);
    await user.type(phone(), "12345");
    await user.click(button());
    expect(screen.getByRole("alert")).toHaveTextContent(f.phoneShape);
    expect(phone()).toHaveFocus();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not send without the consent box", async () => {
    const fetchMock = stubFetch(() => json({ ok: true }));
    const user = userEvent.setup();
    render(<ContactForm c={c} />);
    await fill(user);
    await user.click(consent());
    await user.click(button());
    expect(screen.getByRole("alert")).toHaveTextContent(f.consentRequired);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("takes its messages from the admin's words", async () => {
    const user = userEvent.setup();
    render(
      <GlobalWordsProvider value={{ ...DEFAULTS.global, forms: { ...f, nameRequired: "Who are you?" } }}>
        <ContactForm c={c} />
      </GlobalWordsProvider>,
    );
    await user.click(button());
    expect(screen.getAllByRole("alert")[0]).toHaveTextContent("Who are you?");
  });
});

describe("ContactForm: submit", () => {
  it("posts flow contact to /api/lead, the interest without its article, and swaps to the thanks", async () => {
    const fetchMock = stubFetch(() => json({ ok: true }));
    const user = userEvent.setup();
    render(<ContactForm c={c} />);
    await fill(user);
    await user.click(button());

    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent(c.doneTitle);
    expect(status).toHaveTextContent(c.doneText);
    expect(screen.getByRole("heading", { level: 2, name: c.doneTitle })).toBeInTheDocument();
    expect(status).toHaveFocus();
    expect(screen.queryByRole("button", { name: c.button })).not.toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const { url, method, body } = call(fetchMock);
    expect(url).toBe("/api/lead");
    expect(method).toBe("POST");
    expect(body).toEqual({
      name: "Ada Lovelace",
      interest: guided.label.replace(/^an? /i, ""),
      consent: true,
      email: "ada@example.com",
      flow: "contact",
    });
    expect(guided.label).toMatch(/^an? /);
  });

  it("sends the phone and the message when they are given, trimmed", async () => {
    const fetchMock = stubFetch(() => json({ ok: true }));
    const user = userEvent.setup();
    render(<ContactForm c={c} />);
    await fill(user);
    await user.type(phone(), " +1 555 000 0000 ");
    await user.type(screen.getByRole("textbox", { name: new RegExp(c.message) }), "  Hello there  ");
    await user.click(button());
    await screen.findByRole("status");
    expect(call(fetchMock).body).toMatchObject({ phone: "+1 555 000 0000", message: "Hello there" });
  });

  it("carries the UTM params the visitor landed with", async () => {
    window.history.replaceState(null, "", "/contact?utm_source=newsletter&utm_campaign=launch");
    const fetchMock = stubFetch(() => json({ ok: true }));
    const user = userEvent.setup();
    render(<ContactForm c={c} />);
    await fill(user);
    await user.click(button());
    await screen.findByRole("status");
    expect(call(fetchMock).body).toMatchObject({ source: "newsletter", campaign: "launch" });
  });

  it("posts the honeypot when a bot fills it", async () => {
    const fetchMock = stubFetch(() => json({ ok: true }));
    const user = userEvent.setup();
    const { container } = render(<ContactForm c={c} />);
    await fill(user);
    const trap = container.querySelector<HTMLInputElement>('input[name="company_website"]');
    if (trap) trap.value = "https://spam.example";
    await user.click(button());
    await screen.findByRole("status");
    expect(call(fetchMock).body).toMatchObject({ company_website: "https://spam.example" });
  });

  it("disables the button and says it is sending while the post is out", async () => {
    const answer = deferred<Response>();
    stubFetch(() => answer.promise);
    const user = userEvent.setup();
    render(<ContactForm c={c} />);
    await fill(user);
    await user.click(button());
    const sending = screen.getByRole("button", { name: c.sending });
    expect(sending).toBeDisabled();
    answer.resolve(json({ ok: true }));
    await screen.findByRole("status");
  });

  it.each([
    ["the route refuses", () => json({ ok: false }, 400)],
    ["the network fails", () => Promise.reject(new Error("offline"))],
  ])("keeps what was typed and says so when %s", async (_name, answer) => {
    vi.stubGlobal("fetch", vi.fn(answer));
    const user = userEvent.setup();
    render(<ContactForm c={c} />);
    await fill(user);
    await user.click(button());

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(f.failedMessage);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(name()).toHaveValue("Ada Lovelace");
    expect(email()).toHaveValue("ada@example.com");
    expect(interest()).toHaveValue(guided.label);
    expect(consent()).toBeChecked();
    expect(button()).toBeEnabled();
  });

  it("can be sent again after a failure", async () => {
    let first = true;
    const fetchMock = stubFetch(() => {
      if (first) { first = false; return json({ ok: false }, 500); }
      return json({ ok: true });
    });
    const user = userEvent.setup();
    render(<ContactForm c={c} />);
    await fill(user);
    await user.click(button());
    await screen.findByRole("alert");
    await user.click(button());
    expect(await screen.findByRole("status")).toHaveTextContent(c.doneTitle);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
