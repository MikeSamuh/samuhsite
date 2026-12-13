import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { JobEditor, type JobDraft } from "@/components/admin/JobEditor";
import { ADMIN_API, ADMIN_BASE } from "@/lib/admin/paths";
import { nav } from "../../setup/dom";
import { call, deferred, json, stubFetch } from "../helpers";

// The words editor is Tiptap, tested in RichText.test.tsx. Here it is a
// plain box that reports what is typed, so this file tests the posting.
vi.mock("@/components/admin/RichText", () => ({
  RichText: ({ value, onChange }: { value: string; onChange: (html: string) => void }) => (
    <textarea aria-label="Body" value={value} onChange={(e) => onChange(e.target.value)} />
  ),
}));

const blank: JobDraft = { slug: "", title: "", location: "", remote: false, type: "Full-time", summary: "", html: "", apply: "", status: "draft", posted: "", closes: "" };
const saved: JobDraft = { slug: "head-of-research", title: "Head of Research", location: "New York", remote: true, type: "Contract", summary: "Lead the research.", html: "<p>The role.</p>", apply: "jobs@example.org", status: "open", posted: "2026-12-01", closes: "" };
const meta = { updatedAt: "2026-12-01T10:00:00.000Z", updatedBy: "ada@samuh.org" };

const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const title = () => screen.getByRole("textbox", { name: "Role title" });
/** the field under a label: the editor's labels sit beside their controls, not on them */
const field = (label: string) => screen.getByText(label, { selector: "label.adm-label" }).parentElement?.querySelector("input, select, textarea") as HTMLInputElement | HTMLSelectElement;
const answer = (job: Partial<JobDraft> & { slug: string }, updatedAt = "2026-12-13T09:30:00.000Z") => json({ job: { posted: "", ...job, updatedAt } });

describe("JobEditor: a new posting", () => {
  it("starts untitled, with nothing to save until it has a title", () => {
    render(<JobEditor mode="new" initial={blank} />);
    expect(screen.getByRole("heading", { level: 1, name: "Untitled" })).toBeInTheDocument();
    expect(screen.getByText("New posting")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open the role" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Open the posting/ })).not.toBeInTheDocument();
  });

  it("writes the address from the title as it is typed", async () => {
    render(<JobEditor mode="new" initial={blank} />);
    await userEvent.type(title(), "Head of People’s Café & Ops!");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Head of People’s Café & Ops!");
    expect(field("Address")).toHaveValue("head-of-peoples-cafe-ops");
    expect(screen.getByText("/careers/head-of-peoples-cafe-ops")).toBeInTheDocument();
  });

  it("stops following the title once the address is set by hand", async () => {
    render(<JobEditor mode="new" initial={blank} />);
    await userEvent.type(title(), "First");
    fireEvent.change(field("Address"), { target: { value: "My Own Address" } });
    expect(field("Address")).toHaveValue("my-own-address");
    await userEvent.type(title(), " and more");
    expect(field("Address")).toHaveValue("my-own-address");
  });

  it("posts the draft to the jobs route, then moves to the posting's own page", async () => {
    const fetchMock = stubFetch(() => answer({ slug: "head-of-research" }));
    render(<JobEditor mode="new" initial={blank} />);
    await userEvent.type(title(), "Head of Research");
    await userEvent.type(screen.getByPlaceholderText(/One or two sentences/), "Lead the research.");
    await userEvent.type(screen.getByRole("textbox", { name: "Body" }), "The role.");
    await userEvent.type(field("How to apply"), "jobs@example.org");
    await userEvent.type(field("Location"), "New York");
    await userEvent.click(screen.getByRole("checkbox", { name: /Remote/ }));
    await userEvent.selectOptions(field("Type"), "Contract");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent(`Saved ${when("2026-12-13T09:30:00.000Z")}.`);
    expect(status).not.toHaveTextContent("Live at /careers.");
    const { url, method, body, init } = call(fetchMock);
    expect(url).toBe(`${ADMIN_API}/jobs`);
    expect(method).toBe("POST");
    expect(init.headers).toEqual({ "Content-Type": "application/json" });
    expect(body).toEqual({ ...blank, slug: "head-of-research", title: "Head of Research", summary: "Lead the research.", html: "The role.", apply: "jobs@example.org", location: "New York", remote: true, type: "Contract", status: "draft" });
    expect(nav.replace).toHaveBeenCalledWith(`${ADMIN_BASE}/careers/head-of-research`);
    expect(nav.refresh).toHaveBeenCalledTimes(1);
  });

  it("opens the role in one step: saves it as open and says it is live", async () => {
    const fetchMock = stubFetch(() => answer({ slug: "head-of-research", posted: "2026-12-13" }));
    render(<JobEditor mode="new" initial={blank} />);
    await userEvent.type(title(), "Head of Research");
    await userEvent.click(screen.getByRole("button", { name: "Open the role" }));
    expect(await screen.findByRole("status")).toHaveTextContent(`Saved ${when("2026-12-13T09:30:00.000Z")}. Live at /careers.`);
    expect(call(fetchMock).body).toMatchObject({ status: "open" });
    expect(field("Status")).toHaveValue("open");
    expect(screen.getByRole("button", { name: "Update" })).toBeInTheDocument();
    expect(field("Posted")).toHaveValue("2026-12-13");
  });
});

describe("JobEditor: an existing posting", () => {
  it("shows the posting, when it was saved, a link to it while it is open, and Delete", () => {
    render(<JobEditor mode="edit" initial={saved} meta={meta} />);
    expect(screen.getByRole("heading", { level: 1, name: saved.title })).toBeInTheDocument();
    expect(screen.getByText(`Saved ${when(meta.updatedAt)} by ${meta.updatedBy}`)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Open the posting/ })).toHaveAttribute("href", `/careers/${saved.slug}`);
    expect(screen.getByRole("button", { name: "Delete" })).toBeInTheDocument();
    expect(field("Status")).toHaveValue("open");
    expect(field("Type")).toHaveValue("Contract");
    expect(screen.getByRole("checkbox", { name: /Remote/ })).toBeChecked();
    expect(screen.queryByText("Unsaved changes")).not.toBeInTheDocument();
  });

  it("has no link to a posting that is not open", () => {
    render(<JobEditor mode="edit" initial={{ ...saved, status: "closed" }} meta={meta} />);
    expect(screen.queryByRole("link", { name: /Open the posting/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open the role" })).toBeEnabled();
  });

  it("offers the four kinds of contract and the three states", () => {
    render(<JobEditor mode="edit" initial={saved} meta={meta} />);
    expect(Array.from((field("Type") as HTMLSelectElement).options).map((o) => o.value)).toEqual(["Full-time", "Part-time", "Contract", "Internship"]);
    expect(Array.from((field("Status") as HTMLSelectElement).options).map((o) => o.value)).toEqual(["draft", "open", "closed"]);
  });

  it("keeps its address when the title changes, and says an edit is unsaved", async () => {
    render(<JobEditor mode="edit" initial={saved} meta={meta} />);
    await userEvent.type(title(), " (Senior)");
    expect(field("Address")).toHaveValue(saved.slug);
    expect(screen.getByText("Unsaved changes")).toBeInTheDocument();
  });

  it("warns that a changed address breaks old links", () => {
    render(<JobEditor mode="edit" initial={saved} meta={meta} />);
    fireEvent.change(field("Address"), { target: { value: "research-lead" } });
    expect(screen.getByText("/careers/research-lead. Changing it breaks old links")).toBeInTheDocument();
  });

  it("puts the edit to the posting's own route, under the address it was saved at", async () => {
    const fetchMock = stubFetch(() => answer({ slug: "research-lead", posted: saved.posted }));
    render(<JobEditor mode="edit" initial={saved} meta={meta} />);
    fireEvent.change(field("Address"), { target: { value: "research-lead" } });
    await userEvent.selectOptions(field("Status"), "closed");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    await screen.findByRole("status");
    const { url, method, body } = call(fetchMock);
    expect(url).toBe(`${ADMIN_API}/jobs/${saved.slug}`);
    expect(method).toBe("PUT");
    expect(body).toEqual({ ...saved, slug: "research-lead", status: "closed" });
    expect(nav.replace).toHaveBeenCalledWith(`${ADMIN_BASE}/careers/research-lead`);
    expect(screen.queryByRole("link", { name: /Open the posting/ })).not.toBeInTheDocument();
  });

  it("stays on the page when the address did not change", async () => {
    stubFetch(() => answer({ slug: saved.slug, posted: saved.posted }));
    render(<JobEditor mode="edit" initial={saved} meta={meta} />);
    await userEvent.type(title(), "!");
    await userEvent.click(screen.getByRole("button", { name: "Update" }));
    await screen.findByRole("status");
    expect(nav.replace).not.toHaveBeenCalled();
    expect(nav.refresh).toHaveBeenCalledTimes(1);
  });

  it("holds both buttons while the save is out", async () => {
    const out = deferred<Response>();
    stubFetch(() => out.promise);
    render(<JobEditor mode="edit" initial={saved} meta={meta} />);
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Update" })).toBeDisabled();
    out.resolve(answer({ slug: saved.slug, posted: saved.posted }));
    await screen.findByRole("status");
    expect(screen.getByRole("button", { name: "Save" })).toBeEnabled();
  });

  it("shows the route's reason when it refuses, and keeps the edit", async () => {
    stubFetch(() => json({ error: "A role needs a way to apply before it opens" }, 400));
    render(<JobEditor mode="edit" initial={{ ...saved, status: "draft", apply: "" }} meta={meta} />);
    await userEvent.click(screen.getByRole("button", { name: "Open the role" }));
    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent("A role needs a way to apply before it opens");
    expect(status).toHaveClass("adm-note-error");
    expect(field("Status")).toHaveValue("draft");
    expect(nav.refresh).not.toHaveBeenCalled();
  });

  it("deletes only after the editor confirms, then goes back to the list", async () => {
    const fetchMock = stubFetch(() => json({ ok: true }));
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<JobEditor mode="edit" initial={saved} meta={meta} />);
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(confirm).toHaveBeenCalledWith("Delete this posting? Closing it takes it off the site and keeps it here.");
    expect(fetchMock).not.toHaveBeenCalled();

    confirm.mockReturnValue(true);
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    await vi.waitFor(() => expect(nav.push).toHaveBeenCalledWith(`${ADMIN_BASE}/careers`));
    const { url, method } = call(fetchMock);
    expect(url).toBe(`${ADMIN_API}/jobs/${saved.slug}`);
    expect(method).toBe("DELETE");
  });

  it("stays on the posting when the delete is refused", async () => {
    const fetchMock = stubFetch(() => json({}, 500));
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<JobEditor mode="edit" initial={saved} meta={meta} />);
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(nav.push).not.toHaveBeenCalled();
  });

  it("takes the spaces off the way to apply", () => {
    render(<JobEditor mode="edit" initial={saved} meta={meta} />);
    fireEvent.change(field("How to apply"), { target: { value: "  https://example.org/apply  " } });
    expect(field("How to apply")).toHaveValue("https://example.org/apply");
  });
});
