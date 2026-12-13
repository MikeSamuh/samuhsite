import "../css";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Consent } from "@/components/site/Consent";
import { DEFAULTS } from "@/lib/content/defaults";
import { memoryStorage } from "../helpers";

// The shared setup renders next/script as nothing. Here it shows what it
// was given, so a test can see which tags the answer lets on the page.
vi.mock("next/script", () => ({
  default: ({ id, src, children }: { id?: string; src?: string; children?: ReactNode }) => (
    <div data-testid="tag" data-id={id} data-src={src}>{children}</div>
  ),
}));

const w = DEFAULTS.global.consent;
const KEY = "samuh-consent";
const YEAR = 365 * 24 * 60 * 60 * 1000;
const GA = "G-TEST123";
const PIXEL = "1234567890";

const stored = () => JSON.parse(window.localStorage.getItem(KEY) ?? "null") as { a: boolean; m: boolean; t: number } | null;
const store = (a: boolean, m: boolean, t = Date.now()) => window.localStorage.setItem(KEY, JSON.stringify({ a, m, t }));
const banner = () => screen.queryByRole("region", { name: "Cookies" });
const tags = () => screen.queryAllByTestId("tag");
const settings = () => screen.getByRole("dialog", { hidden: true });

const reload = vi.fn();

beforeEach(() => {
  vi.stubGlobal("localStorage", memoryStorage());
  for (const part of document.cookie.split(";")) {
    const name = part.split("=")[0].trim();
    if (name) document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
  }
  reload.mockClear();
  // jsdom cannot reload, and has no showModal or close on a dialog
  vi.stubGlobal("location", { hostname: window.location.hostname, href: window.location.href, search: "", hash: "", pathname: "/", reload });
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) { this.removeAttribute("open"); };
});

describe("Consent: the question", () => {
  it("asks a visitor who has not answered, with the admin's words and a link to the policy", () => {
    render(<Consent ga={GA} pixel={PIXEL} />);
    const region = screen.getByRole("region", { name: "Cookies" });
    expect(region).toHaveTextContent(w.text);
    expect(within(region).getByRole("link", { name: w.policy })).toHaveAttribute("href", "/cookies");
    expect(within(region).getByRole("button", { name: w.accept })).toBeInTheDocument();
    expect(within(region).getByRole("button", { name: w.decline })).toBeInTheDocument();
    expect(within(region).getByRole("button", { name: w.settings })).toBeInTheDocument();
  });

  it("loads no tag and stores nothing before an answer", () => {
    render(<Consent ga={GA} pixel={PIXEL} />);
    expect(tags()).toHaveLength(0);
    expect(window.localStorage.getItem(KEY)).toBeNull();
  });

  it("uses the words it is given", () => {
    render(<Consent words={{ ...w, accept: "Yes please", text: "Biscuits?" }} />);
    expect(screen.getByRole("button", { name: "Yes please" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Cookies" })).toHaveTextContent("Biscuits?");
  });
});

describe("Consent: accept", () => {
  it("stores both purposes with the time, hides the question and loads both tags", async () => {
    const before = Date.now();
    render(<Consent ga={GA} pixel={PIXEL} />);
    await userEvent.click(screen.getByRole("button", { name: w.accept }));
    const choice = stored();
    expect(choice?.a).toBe(true);
    expect(choice?.m).toBe(true);
    expect(choice?.t).toBeGreaterThanOrEqual(before);
    expect(banner()).not.toBeInTheDocument();

    const ids = tags().map((t) => t.getAttribute("data-id"));
    expect(ids).toContain("ga4");
    expect(ids).toContain("meta-pixel");
    expect(tags().some((t) => t.getAttribute("data-src") === `https://www.googletagmanager.com/gtag/js?id=${GA}`)).toBe(true);
    const ga4 = tags().find((t) => t.getAttribute("data-id") === "ga4");
    expect(ga4).toHaveTextContent(`gtag('config','${GA}'`);
    expect(ga4).toHaveTextContent("analytics_storage:'granted',ad_storage:'granted',ad_user_data:'granted',ad_personalization:'granted'");
    expect(tags().find((t) => t.getAttribute("data-id") === "meta-pixel")).toHaveTextContent(`fbq('init','${PIXEL}')`);
    expect(reload).not.toHaveBeenCalled();
  });

  it("loads no tag where the deployment has no IDs, even with a yes", async () => {
    render(<Consent />);
    await userEvent.click(screen.getByRole("button", { name: w.accept }));
    expect(stored()).toMatchObject({ a: true, m: true });
    expect(tags()).toHaveLength(0);
  });
});

describe("Consent: decline", () => {
  it("is one click on the first layer: stores a no to both, hides the question, loads nothing", async () => {
    render(<Consent ga={GA} pixel={PIXEL} />);
    await userEvent.click(screen.getByRole("button", { name: w.decline }));
    expect(stored()).toMatchObject({ a: false, m: false });
    expect(banner()).not.toBeInTheDocument();
    expect(tags()).toHaveLength(0);
    expect(reload).not.toHaveBeenCalled();
  });
});

describe("Consent: the stored choice", () => {
  it("does not ask again, and loads the tags a stored yes allows", () => {
    store(true, true);
    render(<Consent ga={GA} pixel={PIXEL} />);
    expect(banner()).not.toBeInTheDocument();
    expect(tags().map((t) => t.getAttribute("data-id"))).toEqual(expect.arrayContaining(["ga4", "meta-pixel"]));
  });

  it("does not ask again after a stored no, and loads nothing", () => {
    store(false, false);
    render(<Consent ga={GA} pixel={PIXEL} />);
    expect(banner()).not.toBeInTheDocument();
    expect(tags()).toHaveLength(0);
  });

  it("with analytics alone, loads GA4 with the advertising signals denied and no pixel", () => {
    store(true, false);
    render(<Consent ga={GA} pixel={PIXEL} />);
    const ga4 = tags().find((t) => t.getAttribute("data-id") === "ga4");
    expect(ga4).toHaveTextContent("analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'");
    expect(tags().some((t) => t.getAttribute("data-id") === "meta-pixel")).toBe(false);
  });

  it("with marketing alone, loads the pixel and not GA4", () => {
    store(false, true);
    render(<Consent ga={GA} pixel={PIXEL} />);
    expect(tags().map((t) => t.getAttribute("data-id"))).toEqual(["meta-pixel"]);
  });

  it("asks again once the answer is more than twelve months old", () => {
    store(true, true, Date.now() - YEAR - 1000);
    render(<Consent ga={GA} pixel={PIXEL} />);
    expect(banner()).toBeInTheDocument();
    expect(tags()).toHaveLength(0);
  });

  it("still stands just inside twelve months", () => {
    store(true, true, Date.now() - YEAR + 60_000);
    render(<Consent ga={GA} pixel={PIXEL} />);
    expect(banner()).not.toBeInTheDocument();
  });

  it.each([
    ["not JSON", "{oops"],
    ["without a time", JSON.stringify({ a: true, m: true })],
  ])("asks again when what is stored is %s", (_name, raw) => {
    window.localStorage.setItem(KEY, raw);
    render(<Consent ga={GA} pixel={PIXEL} />);
    expect(banner()).toBeInTheDocument();
    expect(tags()).toHaveLength(0);
  });

  it("follows a choice made in another tab", () => {
    render(<Consent ga={GA} pixel={PIXEL} />);
    expect(banner()).toBeInTheDocument();
    store(false, false);
    act(() => { window.dispatchEvent(new Event("storage")); });
    expect(banner()).not.toBeInTheDocument();
  });
});

describe("Consent: the settings", () => {
  it("is a dialog named by its title, with a switch for each purpose and none pre-ticked", async () => {
    render(<Consent ga={GA} pixel={PIXEL} />);
    await userEvent.click(screen.getByRole("button", { name: w.settings }));
    const dialog = settings();
    expect(dialog).toHaveAttribute("open");
    expect(dialog).toHaveAccessibleName(w.title);
    expect(within(dialog).getByRole("switch", { name: w.analytics, hidden: true })).not.toBeChecked();
    expect(within(dialog).getByRole("switch", { name: w.marketing, hidden: true })).not.toBeChecked();
    expect(within(dialog).getAllByRole("switch", { hidden: true })).toHaveLength(2);
    expect(dialog).toHaveTextContent(w.alwaysOn);
  });

  it("saves the purposes chosen, one without the other", async () => {
    render(<Consent ga={GA} pixel={PIXEL} />);
    await userEvent.click(screen.getByRole("button", { name: w.settings }));
    const dialog = settings();
    fireEvent.click(within(dialog).getByRole("switch", { name: w.analytics, hidden: true }));
    fireEvent.click(within(dialog).getByRole("button", { name: w.save, hidden: true }));
    expect(stored()).toMatchObject({ a: true, m: false });
    expect(dialog).not.toHaveAttribute("open");
    expect(banner()).not.toBeInTheDocument();
    expect(tags().map((t) => t.getAttribute("data-id"))).toContain("ga4");
    expect(tags().some((t) => t.getAttribute("data-id") === "meta-pixel")).toBe(false);
  });

  it("declines everything from the settings", async () => {
    render(<Consent ga={GA} pixel={PIXEL} />);
    await userEvent.click(screen.getByRole("button", { name: w.settings }));
    fireEvent.click(within(settings()).getByRole("button", { name: w.declineAll, hidden: true }));
    expect(stored()).toMatchObject({ a: false, m: false });
    expect(tags()).toHaveLength(0);
  });

  it("opens on the stored answer", () => {
    store(true, false);
    render(<Consent ga={GA} pixel={PIXEL} />);
    act(() => { window.dispatchEvent(new Event("samuh-consent-open")); });
    const dialog = settings();
    expect(dialog).toHaveAttribute("open");
    expect(within(dialog).getByRole("switch", { name: w.analytics, hidden: true })).toBeChecked();
    expect(within(dialog).getByRole("switch", { name: w.marketing, hidden: true })).not.toBeChecked();
  });

  it("opens from anything marked data-cookie-settings, and from a link to #cookies, without following it", async () => {
    store(false, false);
    render(
      <>
        <Consent ga={GA} pixel={PIXEL} />
        <button type="button" data-cookie-settings>Change cookie settings</button>
        <a href="/cookies#cookies">Cookies</a>
        <a href="/elsewhere">Elsewhere</a>
      </>,
    );
    const dialog = settings();
    expect(dialog).not.toHaveAttribute("open");

    await userEvent.click(screen.getByRole("button", { name: "Change cookie settings" }));
    expect(dialog).toHaveAttribute("open");
    fireEvent.click(within(dialog).getByRole("button", { name: w.declineAll, hidden: true }));
    expect(dialog).not.toHaveAttribute("open");

    const link = screen.getByRole("link", { name: "Cookies" });
    const followed = fireEvent.click(link);
    expect(followed).toBe(false);
    expect(dialog).toHaveAttribute("open");
  });

  it("leaves other links alone", () => {
    store(false, false);
    render(
      <>
        <Consent />
        <a href="/elsewhere" onClick={(e) => e.preventDefault()}>Elsewhere</a>
      </>,
    );
    fireEvent.click(screen.getByRole("link", { name: "Elsewhere" }));
    expect(settings()).not.toHaveAttribute("open");
  });

  it("closes on a click on the backdrop and stores nothing", async () => {
    render(<Consent />);
    await userEvent.click(screen.getByRole("button", { name: w.settings }));
    const dialog = settings();
    fireEvent.click(dialog);
    expect(dialog).not.toHaveAttribute("open");
    expect(window.localStorage.getItem(KEY)).toBeNull();
  });
});

describe("Consent: withdrawing", () => {
  it("deletes the tags' cookies, keeps the others, stores the no and reloads the page", () => {
    store(true, true);
    document.cookie = "_ga=GA1.1.1; path=/";
    document.cookie = "_ga_ABC=GS1.1; path=/";
    document.cookie = "_fbp=fb.1.1; path=/";
    document.cookie = "theme=dark; path=/";
    render(<Consent ga={GA} pixel={PIXEL} />);
    act(() => { window.dispatchEvent(new Event("samuh-consent-open")); });
    fireEvent.click(within(settings()).getByRole("button", { name: w.declineAll, hidden: true }));

    expect(stored()).toMatchObject({ a: false, m: false });
    expect(document.cookie).not.toContain("_ga");
    expect(document.cookie).not.toContain("_fbp");
    expect(document.cookie).toContain("theme=dark");
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("reloads when one purpose is taken away and the other kept", () => {
    store(true, true);
    render(<Consent ga={GA} pixel={PIXEL} />);
    act(() => { window.dispatchEvent(new Event("samuh-consent-open")); });
    const dialog = settings();
    fireEvent.click(within(dialog).getByRole("switch", { name: w.marketing, hidden: true }));
    fireEvent.click(within(dialog).getByRole("button", { name: w.save, hidden: true }));
    expect(stored()).toMatchObject({ a: true, m: false });
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("does not reload when more is allowed than before", () => {
    store(true, false);
    render(<Consent ga={GA} pixel={PIXEL} />);
    act(() => { window.dispatchEvent(new Event("samuh-consent-open")); });
    fireEvent.click(within(settings()).getByRole("button", { name: w.accept, hidden: true }));
    expect(stored()).toMatchObject({ a: true, m: true });
    expect(reload).not.toHaveBeenCalled();
    expect(tags().some((t) => t.getAttribute("data-id") === "meta-pixel")).toBe(true);
  });
});
