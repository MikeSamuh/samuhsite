import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ContentEditor } from "@/components/admin/ContentEditor";
import { ADMIN_API } from "@/lib/admin/paths";
import { SCHEMA, type PageSchema } from "@/lib/content/schema";
import { DEFAULTS } from "@/lib/content/defaults";
import { nav } from "../../setup/dom";
import { call, deferred, json, stubFetch } from "../helpers";

/** a small page in the schema's own shape: every kind of field once */
const schema: PageSchema = {
  id: "about",
  name: "About",
  note: "A test page.",
  path: "/about",
  sections: [
    {
      key: "head",
      label: "Page head",
      note: "The top of the page",
      fields: [
        { key: "title", label: "Title", type: "text", help: "The page's one h1", max: 10 },
        { key: "lede", label: "Lede", type: "textarea" },
        { key: "link", label: "Link", type: "url" },
        { key: "photo", label: "Photo", type: "image" },
      ],
    },
    {
      key: "faq",
      label: "Questions",
      fields: [
        { key: "items", label: "Questions", type: "list", itemName: "question", help: "Asked often", fields: [{ key: "q", label: "Question", type: "text" }, { key: "a", label: "Answer", type: "textarea" }] },
      ],
    },
  ],
};

const initial = {
  head: { title: "About us", lede: "Who we are.", link: "https://example.org", photo: "" },
  faq: { items: [{ q: "First?", a: "One." }, { q: "Second?", a: "Two." }, { q: "", a: "Three." }] },
};

const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const status = () => screen.getByRole("status");
const save = () => screen.getByRole("button", { name: "Save" });
const discard = () => screen.getByRole("button", { name: "Discard" });
const view = (meta: { updatedAt: string; updatedBy: string } | null = null) => render(<ContentEditor schema={schema} initial={initial} meta={meta} />);
const items = () => Array.from(document.querySelectorAll<HTMLElement>(".adm-list-item"));
const questions = () => screen.getAllByRole("textbox", { name: "Question", hidden: true }).map((i) => (i as HTMLInputElement).value);

const reload = vi.fn();
beforeEach(() => {
  reload.mockClear();
  vi.stubGlobal("location", { href: "http://localhost/", reload });
});

describe("ContentEditor: what renders", () => {
  it("heads the page with its name, where it was last saved and by whom, and a link to see it", () => {
    view({ updatedAt: "2026-12-01T10:00:00.000Z", updatedBy: "ada@samuh.org" });
    expect(screen.getByRole("heading", { level: 1, name: "About" })).toBeInTheDocument();
    expect(screen.getByText(`Saved ${when("2026-12-01T10:00:00.000Z")} by ada@samuh.org`)).toBeInTheDocument();
    const link = screen.getByRole("link", { name: /Open the page/ });
    expect(link).toHaveAttribute("href", "/about");
    expect(link).toHaveAttribute("target", "_blank");
  });

  it("says Defaults for a page that was never saved", () => {
    view();
    expect(screen.getByText("Defaults")).toBeInTheDocument();
  });

  it("opens the first section and keeps the others folded", () => {
    view();
    const sections = document.querySelectorAll("details.adm-sec");
    expect(sections).toHaveLength(2);
    expect(sections[0]).toHaveAttribute("open");
    expect(sections[1]).not.toHaveAttribute("open");
    expect(sections[0].querySelector("summary")).toHaveTextContent("Page head");
    expect(sections[0].querySelector("summary")).toHaveTextContent("The top of the page");
  });

  it("gives each field the control for its type, labelled, with its value", () => {
    view();
    const title = screen.getByLabelText("Title");
    expect(title).toHaveValue("About us");
    expect(title).toHaveAttribute("type", "text");
    expect(screen.getByLabelText("Lede").tagName).toBe("TEXTAREA");
    expect(screen.getByLabelText("Lede")).toHaveValue("Who we are.");
    expect(screen.getByLabelText("Link")).toHaveAttribute("type", "url");
    expect(screen.getByRole("textbox", { name: "Image path or URL" })).toBeInTheDocument();
    expect(screen.getByText("The page's one h1")).toBeInTheDocument();
  });

  it("counts a field against its soft limit, and flags it when over", async () => {
    view();
    const count = () => document.querySelector(".adm-count");
    expect(count()).toHaveTextContent("8 / 10");
    expect(count()).not.toHaveAttribute("data-over");
    await userEvent.type(screen.getByLabelText("Title"), "!!!");
    expect(count()).toHaveTextContent("11 / 10");
    expect(count()).toHaveAttribute("data-over", "true");
    expect(save()).toBeEnabled();
  });

  it("has nothing to save or discard at first", () => {
    view();
    expect(status()).toHaveTextContent("No changes");
    expect(save()).toBeDisabled();
    expect(discard()).toBeDisabled();
  });
});

describe("ContentEditor: a list", () => {
  it("shows each item numbered and titled by its first field, or by its place when that is empty", () => {
    view();
    expect(items().map((d) => d.querySelector("summary > span")?.textContent?.replace(/ /g, " "))).toEqual(["01  First?", "02  Second?", "03  question 3"]);
    expect(screen.getByText("Asked often")).toBeInTheDocument();
  });

  it("edits a field of an item", () => {
    view();
    fireEvent.change(screen.getAllByRole("textbox", { name: "Answer", hidden: true })[1], { target: { value: "Two, revised." } });
    expect(screen.getAllByRole("textbox", { name: "Answer", hidden: true })[1]).toHaveValue("Two, revised.");
    expect(status()).toHaveTextContent("Unsaved changes");
  });

  it("moves an item up and down, and not past either end", () => {
    view();
    expect(within(items()[0]).getByRole("button", { name: "Move up", hidden: true })).toBeDisabled();
    expect(within(items()[2]).getByRole("button", { name: "Move down", hidden: true })).toBeDisabled();
    fireEvent.click(within(items()[0]).getByRole("button", { name: "Move down", hidden: true }));
    expect(questions()).toEqual(["Second?", "First?", ""]);
    fireEvent.click(within(items()[1]).getByRole("button", { name: "Move up", hidden: true }));
    expect(questions()).toEqual(["First?", "Second?", ""]);
  });

  it("removes an item only after the editor confirms", () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    view();
    fireEvent.click(within(items()[0]).getByRole("button", { name: "Remove", hidden: true }));
    expect(confirm).toHaveBeenCalledWith("Remove this question?");
    expect(questions()).toHaveLength(3);
    confirm.mockReturnValue(true);
    fireEvent.click(within(items()[0]).getByRole("button", { name: "Remove", hidden: true }));
    expect(questions()).toEqual(["Second?", ""]);
  });

  it("adds an empty item at the end", () => {
    view();
    fireEvent.click(screen.getByRole("button", { name: "+ Add question", hidden: true }));
    expect(questions()).toEqual(["First?", "Second?", "", ""]);
    expect(status()).toHaveTextContent("Unsaved changes");
  });
});

describe("ContentEditor: saving", () => {
  it("puts the whole page to its content route, says when it was saved and refreshes", async () => {
    const fetchMock = stubFetch(() => json({ updatedAt: "2026-12-13T09:30:00.000Z" }));
    view();
    await userEvent.clear(screen.getByLabelText("Title"));
    await userEvent.type(screen.getByLabelText("Title"), "About Samuh");
    expect(status()).toHaveTextContent("Unsaved changes");
    expect(status()).toHaveAttribute("data-tone", "dirty");
    await userEvent.click(save());

    await vi.waitFor(() => expect(status()).toHaveTextContent(`Saved ${when("2026-12-13T09:30:00.000Z")}. The site is updating.`));
    expect(status()).toHaveAttribute("data-tone", "ok");
    const { url, method, body, init } = call(fetchMock);
    expect(url).toBe(`${ADMIN_API}/content/about`);
    expect(method).toBe("PUT");
    expect(init.headers).toEqual({ "Content-Type": "application/json" });
    expect(body).toEqual({ ...initial, head: { ...initial.head, title: "About Samuh" } });
    expect(nav.refresh).toHaveBeenCalledTimes(1);
    expect(save()).toBeDisabled();
    expect(discard()).toBeDisabled();
  });

  it("says it is saving and holds the button while the request is out", async () => {
    const answer = deferred<Response>();
    stubFetch(() => answer.promise);
    view();
    await userEvent.type(screen.getByLabelText("Title"), "!");
    await userEvent.click(save());
    expect(screen.getByRole("button", { name: "Saving…" })).toBeDisabled();
    answer.resolve(json({ updatedAt: "2026-12-13T09:30:00.000Z" }));
    await vi.waitFor(() => expect(save()).toBeDisabled());
  });

  it("keeps the edits when the route refuses, and lets the editor try again", async () => {
    stubFetch(() => json({ error: "Not signed in" }, 401));
    view();
    await userEvent.type(screen.getByLabelText("Title"), "!");
    await userEvent.click(save());
    await vi.waitFor(() => expect(status()).toHaveAttribute("data-tone", "error"));
    expect(screen.getByLabelText("Title")).toHaveValue("About us!");
    expect(save()).toBeEnabled();
    expect(nav.refresh).not.toHaveBeenCalled();
  });

  it("shows the route's reason once the page is no longer dirty", async () => {
    stubFetch(() => json({ error: "Not signed in" }, 401));
    view();
    await userEvent.type(screen.getByLabelText("Title"), "!");
    await userEvent.click(save());
    await vi.waitFor(() => expect(status()).toHaveAttribute("data-tone", "error"));
    await userEvent.click(discard());
    expect(status()).toHaveTextContent("Not signed in");
  });

  it("discards the edits back to what was last saved", async () => {
    view();
    await userEvent.type(screen.getByLabelText("Title"), "!");
    fireEvent.click(screen.getByRole("button", { name: "+ Add question", hidden: true }));
    await userEvent.click(discard());
    expect(screen.getByLabelText("Title")).toHaveValue("About us");
    expect(questions()).toHaveLength(3);
    expect(status()).toHaveTextContent("No changes");
    expect(save()).toBeDisabled();
  });

  it("warns before the tab is closed on unsaved changes, and not otherwise", async () => {
    view();
    const clean = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(clean);
    expect(clean.defaultPrevented).toBe(false);

    await userEvent.type(screen.getByLabelText("Title"), "!");
    const dirty = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(dirty);
    expect(dirty.defaultPrevented).toBe(true);
  });
});

describe("ContentEditor: reset", () => {
  it("deletes what is saved for the page only after the editor confirms, then reloads", async () => {
    const fetchMock = stubFetch(() => json({ ok: true }));
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    view();
    await userEvent.click(screen.getByRole("button", { name: "Reset to defaults" }));
    expect(confirm).toHaveBeenCalledWith("Reset About to the defaults? Everything saved for this page goes.");
    expect(fetchMock).not.toHaveBeenCalled();

    confirm.mockReturnValue(true);
    await userEvent.click(screen.getByRole("button", { name: "Reset to defaults" }));
    await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
    const { url, method } = call(fetchMock);
    expect(url).toBe(`${ADMIN_API}/content/about`);
    expect(method).toBe("DELETE");
    expect(status()).toHaveTextContent("Reset. Reloading the defaults.");
    expect(nav.refresh).toHaveBeenCalledTimes(1);
  });

  it("says it could not reset, and does not reload, when the route refuses", async () => {
    stubFetch(() => json({}, 500));
    vi.spyOn(window, "confirm").mockReturnValue(true);
    view();
    await userEvent.click(screen.getByRole("button", { name: "Reset to defaults" }));
    await vi.waitFor(() => expect(status()).toHaveTextContent("Could not reset"));
    expect(status()).toHaveAttribute("data-tone", "error");
    expect(reload).not.toHaveBeenCalled();
  });
});

describe("ContentEditor over the site's own schema", () => {
  it.each(SCHEMA.map((s) => [s.id, s] as const))("renders the %s page from its defaults without a field left unlabelled", (_id, page) => {
    const value = DEFAULTS[page.id] as unknown as Record<string, Record<string, unknown>>;
    const { container } = render(<ContentEditor schema={page} initial={value} meta={null} />);
    expect(screen.getByRole("heading", { level: 1, name: page.name })).toBeInTheDocument();
    expect(container.querySelectorAll("details.adm-sec")).toHaveLength(page.sections.length);
    expect(save()).toBeDisabled();
    for (const el of Array.from(container.querySelectorAll<HTMLElement>(".adm-field > input[id], .adm-field > textarea[id]"))) {
      expect(container.querySelector(`label[for="${el.id}"]`)).not.toBeNull();
    }
  });
});
