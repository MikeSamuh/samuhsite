import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PostEditor, type PostDraft } from "@/components/admin/PostEditor";
import { ADMIN_API, ADMIN_BASE } from "@/lib/admin/paths";
import { TOPICS } from "@/lib/insights-shared";
import { nav } from "../../setup/dom";
import { call, deferred, json, stubFetch } from "../helpers";

// The words editor is Tiptap, tested in RichText.test.tsx (jsdom runs the
// real one there). Here it is a plain box that reports what is typed, so
// this file tests the post's fields and its saving.
vi.mock("@/components/admin/RichText", () => ({
  RichText: ({ value, onChange }: { value: string; onChange: (html: string) => void }) => (
    <textarea aria-label="Body" value={value} onChange={(e) => onChange(e.target.value)} />
  ),
}));

const blank: PostDraft = { slug: "", title: "", type: "article", status: "draft", date: "", author: "", summary: "", tags: [], cover: "", videoUrl: "", duration: "", readTime: "", html: "" };
const saved: PostDraft = { slug: "how-teams-work", title: "How teams work", type: "article", status: "published", date: "2026-11-05", author: "Ada", summary: "A stand-first.", tags: ["rituals"], cover: "/covers/a.jpg", videoUrl: "", duration: "", readTime: "4 min", html: "<p>Body</p>" };
const meta = { createdAt: "2026-11-05T10:00:00.000Z", updatedAt: "2026-12-01T10:00:00.000Z", updatedBy: "ada@samuh.org", from: "admin" as const };

const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const title = () => screen.getByRole("textbox", { name: "Title" });
/** the field under a label: the editor's labels sit beside their controls, not on them */
const field = (label: string) => screen.getByText(label, { selector: "label.adm-label" }).parentElement?.querySelector("input, select, textarea") as HTMLInputElement | HTMLSelectElement;
const answer = (slug: string, updatedAt = "2026-12-13T09:30:00.000Z") => json({ post: { slug, updatedAt } });

describe("PostEditor: a new post", () => {
  it("starts untitled, with nothing to save until it has a title", () => {
    render(<PostEditor mode="new" initial={blank} />);
    expect(screen.getByRole("heading", { level: 1, name: "Untitled" })).toBeInTheDocument();
    expect(screen.getByText("New post")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Publish" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();
  });

  it("writes the address from the title until the address is set by hand", async () => {
    render(<PostEditor mode="new" initial={blank} />);
    await userEvent.type(title(), "Why “Rituals” Matter: A Team’s View");
    expect(field("Address")).toHaveValue("why-rituals-matter-a-teams-view");
    expect(screen.getByText("/insights/why-rituals-matter-a-teams-view")).toBeInTheDocument();
    fireEvent.change(field("Address"), { target: { value: "Rituals 101" } });
    await userEvent.type(title(), "!");
    expect(field("Address")).toHaveValue("rituals-101");
  });

  it("offers every topic as a toggle", async () => {
    render(<PostEditor mode="new" initial={blank} />);
    for (const t of TOPICS) expect(screen.getByRole("button", { name: t })).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(screen.getByRole("button", { name: TOPICS[1] }));
    expect(screen.getByRole("button", { name: TOPICS[1] })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(screen.getByRole("button", { name: TOPICS[1] }));
    expect(screen.getByRole("button", { name: TOPICS[1] })).toHaveAttribute("aria-pressed", "false");
  });

  it("posts the draft to the posts route, then moves to the post's own page", async () => {
    const fetchMock = stubFetch(() => answer("how-teams-work"));
    render(<PostEditor mode="new" initial={blank} />);
    await userEvent.type(title(), "How teams work");
    await userEvent.type(screen.getByPlaceholderText(/One or two sentences/), "A stand-first.");
    await userEvent.type(screen.getByRole("textbox", { name: "Body" }), "Body");
    await userEvent.type(field("Author"), "Ada");
    await userEvent.type(field("Read time"), "4 min");
    await userEvent.click(screen.getByRole("button", { name: TOPICS[0] }));
    await userEvent.click(screen.getByRole("button", { name: TOPICS[2] }));
    fireEvent.change(field("Date"), { target: { value: "2026-11-05" } });
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent(`Saved ${when("2026-12-13T09:30:00.000Z")}.`);
    expect(status).not.toHaveTextContent("Live at /insights.");
    const { url, method, body, init } = call(fetchMock);
    expect(url).toBe(`${ADMIN_API}/posts`);
    expect(method).toBe("POST");
    expect(init.headers).toEqual({ "Content-Type": "application/json" });
    expect(body).toEqual({ ...blank, slug: "how-teams-work", title: "How teams work", summary: "A stand-first.", html: "Body", author: "Ada", readTime: "4 min", tags: [TOPICS[0], TOPICS[2]], date: "2026-11-05", status: "draft" });
    expect(nav.replace).toHaveBeenCalledWith(`${ADMIN_BASE}/blog/how-teams-work`);
    expect(nav.refresh).toHaveBeenCalledTimes(1);
  });

  it("publishes in one step and says it is live", async () => {
    const fetchMock = stubFetch(() => answer("how-teams-work"));
    render(<PostEditor mode="new" initial={blank} />);
    await userEvent.type(title(), "How teams work");
    await userEvent.click(screen.getByRole("button", { name: "Publish" }));
    expect(await screen.findByRole("status")).toHaveTextContent(`Saved ${when("2026-12-13T09:30:00.000Z")}. Live at /insights.`);
    expect(call(fetchMock).body).toMatchObject({ status: "published" });
    expect(field("Status")).toHaveValue("published");
    expect(screen.getByRole("button", { name: "Update" })).toBeInTheDocument();
  });
});

describe("PostEditor: the kind of post", () => {
  it("shows the read time for an article and no video fields", () => {
    render(<PostEditor mode="new" initial={blank} />);
    expect(field("Read time")).toBeInTheDocument();
    expect(screen.queryByText("YouTube URL")).not.toBeInTheDocument();
  });

  it("shows the video's fields for a video, in place of the read time", async () => {
    render(<PostEditor mode="new" initial={blank} />);
    await userEvent.selectOptions(field("Kind"), "video");
    expect(field("YouTube URL")).toHaveAttribute("type", "url");
    expect(field("Length")).toBeInTheDocument();
    expect(field("Episode number")).toHaveAttribute("type", "number");
    expect(screen.queryByText("Read time")).not.toBeInTheDocument();
  });

  it("sends the episode as a number, and leaves it out when there is none", async () => {
    const fetchMock = stubFetch(() => answer("episode-nineteen"));
    render(<PostEditor mode="new" initial={{ ...blank, type: "video", title: "Episode nineteen", slug: "episode-nineteen" }} />);
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await screen.findByRole("status");
    expect(call(fetchMock).body).not.toHaveProperty("episode");

    fireEvent.change(field("Episode number"), { target: { value: "19" } });
    fireEvent.change(field("YouTube URL"), { target: { value: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" } });
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(call(fetchMock, 1).body).toMatchObject({ episode: 19, videoUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", type: "video" });
  });

  it("notes the transcript kept under a video", () => {
    render(<PostEditor mode="edit" initial={{ ...saved, type: "video", transcript: "ep19.md" }} meta={meta} />);
    expect(screen.getByText("Transcript: ep19.md, kept under the video.")).toBeInTheDocument();
  });
});

describe("PostEditor: an existing post", () => {
  it("shows the post, when it was saved, a link to it while it is published, and Delete", () => {
    render(<PostEditor mode="edit" initial={saved} meta={meta} />);
    expect(screen.getByRole("heading", { level: 1, name: saved.title })).toBeInTheDocument();
    expect(screen.getByText(`Saved ${when(meta.updatedAt)} by ${meta.updatedBy}`)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Open the post/ })).toHaveAttribute("href", `/insights/${saved.slug}`);
    expect(screen.getByRole("button", { name: "Delete" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "rituals" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByText("Unsaved changes")).not.toBeInTheDocument();
  });

  it("has no link to a post that is not published", () => {
    render(<PostEditor mode="edit" initial={{ ...saved, status: "review" }} meta={meta} />);
    expect(screen.queryByRole("link", { name: /Open the post/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Publish" })).toBeEnabled();
  });

  it("offers the three states and the two kinds", () => {
    render(<PostEditor mode="edit" initial={saved} meta={meta} />);
    expect(Array.from((field("Status") as HTMLSelectElement).options).map((o) => o.value)).toEqual(["draft", "review", "published"]);
    expect(Array.from((field("Kind") as HTMLSelectElement).options).map((o) => o.value)).toEqual(["article", "video"]);
  });

  it("keeps its address when the title changes, and says an edit is unsaved", async () => {
    render(<PostEditor mode="edit" initial={saved} meta={meta} />);
    await userEvent.type(title(), " again");
    expect(field("Address")).toHaveValue(saved.slug);
    expect(screen.getByText("Unsaved changes")).toBeInTheDocument();
  });

  it("puts the edit to the post's own route, under the address it was saved at, and follows a new address", async () => {
    const fetchMock = stubFetch(() => answer("how-teams-really-work"));
    render(<PostEditor mode="edit" initial={saved} meta={meta} />);
    fireEvent.change(field("Address"), { target: { value: "how-teams-really-work" } });
    expect(screen.getByText("/insights/how-teams-really-work. Changing it breaks old links")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await screen.findByRole("status");
    const { url, method, body } = call(fetchMock);
    expect(url).toBe(`${ADMIN_API}/posts/${saved.slug}`);
    expect(method).toBe("PUT");
    expect(body).toEqual({ ...saved, slug: "how-teams-really-work" });
    expect(nav.replace).toHaveBeenCalledWith(`${ADMIN_BASE}/blog/how-teams-really-work`);
  });

  it("takes a post off the site by saving it as a draft", async () => {
    const fetchMock = stubFetch(() => answer(saved.slug));
    render(<PostEditor mode="edit" initial={saved} meta={meta} />);
    await userEvent.selectOptions(field("Status"), "draft");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    const status = await screen.findByRole("status");
    expect(status).not.toHaveTextContent("Live at /insights.");
    expect(call(fetchMock).body).toMatchObject({ status: "draft" });
    expect(nav.replace).not.toHaveBeenCalled();
    expect(screen.queryByRole("link", { name: /Open the post/ })).not.toBeInTheDocument();
  });

  it("holds both buttons while the save is out", async () => {
    const out = deferred<Response>();
    stubFetch(() => out.promise);
    render(<PostEditor mode="edit" initial={saved} meta={meta} />);
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Update" })).toBeDisabled();
    out.resolve(answer(saved.slug));
    await screen.findByRole("status");
  });

  it("shows the route's reason when it refuses, and keeps the edit", async () => {
    stubFetch(() => json({ error: "A published post needs a date" }, 400));
    render(<PostEditor mode="edit" initial={{ ...saved, status: "draft", date: "" }} meta={meta} />);
    await userEvent.click(screen.getByRole("button", { name: "Publish" }));
    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent("A published post needs a date");
    expect(status).toHaveClass("adm-note-error");
    expect(field("Status")).toHaveValue("draft");
    expect(nav.refresh).not.toHaveBeenCalled();
  });

  it("says it could not save when the network fails", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("offline"))));
    render(<PostEditor mode="edit" initial={saved} meta={meta} />);
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("status")).toHaveTextContent("offline");
  });

  it("deletes only after the editor confirms, then goes back to the list", async () => {
    const fetchMock = stubFetch(() => json({ ok: true }));
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<PostEditor mode="edit" initial={saved} meta={meta} />);
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(confirm).toHaveBeenCalledWith("Delete this post? If it came from a file in the repo, the file shows again.");
    expect(fetchMock).not.toHaveBeenCalled();

    confirm.mockReturnValue(true);
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    await vi.waitFor(() => expect(nav.push).toHaveBeenCalledWith(`${ADMIN_BASE}/blog`));
    const { url, method } = call(fetchMock);
    expect(url).toBe(`${ADMIN_API}/posts/${saved.slug}`);
    expect(method).toBe("DELETE");
  });
});

describe("PostEditor: a post that is a file in the repo", () => {
  it("says saving makes an admin copy, and has no Delete", () => {
    render(<PostEditor mode="file" initial={saved} />);
    expect(screen.getByText("Repo file. Saving makes an admin copy that replaces it.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Open the post/ })).toBeInTheDocument();
  });

  it("saves its copy with a PUT to the post's route", async () => {
    const fetchMock = stubFetch(() => answer(saved.slug));
    render(<PostEditor mode="file" initial={saved} />);
    await userEvent.type(title(), "!");
    await userEvent.click(screen.getByRole("button", { name: "Update" }));
    await screen.findByRole("status");
    expect(call(fetchMock).url).toBe(`${ADMIN_API}/posts/${saved.slug}`);
    expect(call(fetchMock).method).toBe("PUT");
  });
});
