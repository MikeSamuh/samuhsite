import "./_mocks";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import CareersPage, { generateMetadata as indexMetadata } from "@/app/(site)/careers/page";
import JobPage, { dynamicParams, generateMetadata, generateStaticParams } from "@/app/(site)/careers/[slug]/page";
import { applyHref, saveJob, type Job } from "@/lib/admin/jobs";
import { DEFAULTS } from "@/lib/content/defaults";
import { formatDate } from "@/lib/insights";
import { breadcrumbLd, jobLd, pageMeta, SITE_NAME } from "@/lib/seo";
import { CAREERS_PATH, ROUTES } from "@/lib/site";
import { hrefsIn, props, textOf } from "./_kit";

/** /careers and /careers/<slug>. Roles are saved to the store in memory
 *  through the admin's own saveJob. */

const c = DEFAULTS.careers;
const BY = "test@samuh.org";
const ROLE = { title: "Team Coach", type: "Contract", summary: "Coach leadership teams through a sprint.", html: "<p>What the work is.</p>", apply: "https://example.com/apply", status: "open", location: "New York", remote: true, posted: "2026-12-01", closes: "2026-12-31" };
const hrefOf = (j: Pick<Job, "slug">) => `${CAREERS_PATH}/${j.slug}`;
const ld = (container: HTMLElement) => [...container.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent ?? "null") as unknown);
const asJson = (v: unknown) => JSON.parse(JSON.stringify(v)) as unknown;

describe("/careers", () => {
  it("says there are no open roles, and invites a note, when none is open", async () => {
    const { container } = render(await CareersPage());
    expect(textOf(container.querySelector("h1"))).toBe(c.head.title);
    expect(container.querySelector(".lede")).toHaveTextContent(c.head.ledeNone);
    expect(container.querySelector("#roles")).toBeNull();
    const note = container.querySelector<HTMLElement>("#note")!;
    expect(note).toHaveTextContent(c.note.title);
    expect(note).toHaveTextContent(c.note.text);
    expect(screen.getByRole("button", { name: new RegExp(c.note.button) })).toBeInTheDocument();
    expect(screen.getByLabelText(new RegExp(c.note.messageLabel))).toBeInTheDocument();
  });

  it("lists an open role with its details, as a link to its page, and drops the note", async () => {
    const job = await saveJob(ROLE, BY);
    const { container } = render(await CareersPage());
    expect(container.querySelector(".lede")).toHaveTextContent(c.head.ledeOpen);
    expect(container.querySelector("#note")).toBeNull();
    const roles = container.querySelector<HTMLElement>("#roles")!;
    expect(textOf(roles.querySelector("h2"))).toBe(c.roles.one);
    expect(hrefsIn(roles)).toEqual([hrefOf(job)]);
    const line = roles.querySelector("a")!;
    expect(line).toHaveTextContent(ROLE.title);
    expect(line).toHaveTextContent(ROLE.summary);
    expect(textOf(line.querySelector(".careers-meta"))).toBe([c.roles.remote, ROLE.location, ROLE.type, `${c.roles.posted} ${formatDate(ROLE.posted)}`].join(" · "));
  });

  it("counts the roles in the heading, and lists the newest first", async () => {
    const older = await saveJob({ ...ROLE, title: "Older role", posted: "2026-11-01" }, BY);
    const newer = await saveJob({ ...ROLE, title: "Newer role", posted: "2026-12-10" }, BY);
    const { container } = render(await CareersPage());
    const roles = container.querySelector<HTMLElement>("#roles")!;
    expect(textOf(roles.querySelector("h2"))).toBe(c.roles.many.replace("{n}", "2"));
    expect(hrefsIn(roles)).toEqual([hrefOf(newer), hrefOf(older)]);
  });

  it("shows neither a draft nor a closed role", async () => {
    await saveJob({ ...ROLE, title: "Draft role", status: "draft" }, BY);
    await saveJob({ ...ROLE, title: "Closed role", status: "closed" }, BY);
    const { container } = render(await CareersPage());
    expect(container.querySelector("#roles")).toBeNull();
    expect(container).not.toHaveTextContent("Draft role");
    expect(container).not.toHaveTextContent("Closed role");
    expect(container.querySelector(".lede")).toHaveTextContent(c.head.ledeNone);
  });

  it("has one h1 with roles open too", async () => {
    await saveJob(ROLE, BY);
    const { container } = render(await CareersPage());
    expect(container.querySelectorAll("h1")).toHaveLength(1);
  });

  it("takes its metadata from the content layer, at the careers path", async () => {
    expect(await indexMetadata()).toEqual(pageMeta({ title: c.meta.title, description: c.meta.description, path: CAREERS_PATH }));
  });
});

describe("/careers/[slug]", () => {
  it("builds a page for each open role, and for no other", async () => {
    expect(await generateStaticParams()).toEqual([]);
    const open = await saveJob(ROLE, BY);
    await saveJob({ ...ROLE, title: "Draft role", status: "draft" }, BY);
    await saveJob({ ...ROLE, title: "Closed role", status: "closed" }, BY);
    expect(await generateStaticParams()).toEqual([{ slug: open.slug }]);
    expect(dynamicParams).toBe(true);
  });

  it("renders the role: one h1, its details, its body and the way back", async () => {
    const job = await saveJob(ROLE, BY);
    const { container } = render(await JobPage(props({ slug: job.slug })));
    const h1 = container.querySelectorAll("h1");
    expect(h1).toHaveLength(1);
    expect(textOf(h1[0])).toBe(ROLE.title);
    expect(container.querySelector(".lede")).toHaveTextContent(ROLE.summary);
    const meta = textOf(container.querySelector(".ins-meta"));
    expect(meta).toContain(`${c.job.where}${c.roles.remote} · ${ROLE.location}`);
    expect(meta).toContain(`${c.job.type}${ROLE.type}`);
    expect(meta).toContain(`${c.job.posted}${formatDate(ROLE.posted)}`);
    expect(meta).toContain(`${c.job.closes}${formatDate(ROLE.closes)}`);
    expect(container.querySelector(".ins-rich")).toHaveTextContent("What the work is.");
    expect(screen.getByRole("heading", { level: 2, name: c.job.howToApply })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: c.head.kicker })).toHaveAttribute("href", CAREERS_PATH);
    expect(screen.getByRole("link", { name: new RegExp(c.job.all) })).toHaveAttribute("href", CAREERS_PATH);
  });

  it("opens an apply link in a new tab, without handing over the opener", async () => {
    const job = await saveJob(ROLE, BY);
    render(await JobPage(props({ slug: job.slug })));
    const apply = screen.getByRole("link", { name: new RegExp(c.job.apply) });
    expect(apply).toHaveAttribute("href", applyHref(ROLE.apply));
    expect(apply).toHaveAttribute("href", ROLE.apply);
    expect(apply).toHaveAttribute("target", "_blank");
    expect(apply.getAttribute("rel")).toContain("noopener");
  });

  it("says where a role is to be agreed when it has no place and is not remote", async () => {
    const job = await saveJob({ ...ROLE, location: "", remote: false, closes: "" }, BY);
    const { container } = render(await JobPage(props({ slug: job.slug })));
    const meta = textOf(container.querySelector(".ins-meta"));
    expect(meta).toContain(`${c.job.where}${c.job.tbd}`);
    expect(meta).not.toContain(c.job.closes);
  });

  it("publishes the role as a JobPosting, with its trail", async () => {
    const job = await saveJob(ROLE, BY);
    const { container } = render(await JobPage(props({ slug: job.slug })));
    const blocks = ld(container);
    expect(blocks).toContainEqual(asJson(jobLd(job)));
    expect(blocks).toContainEqual(breadcrumbLd([{ name: "Home", path: ROUTES.home }, { name: c.head.kicker, path: CAREERS_PATH }, { name: job.title, path: hrefOf(job) }]));
  });

  it("gives the role its own metadata, canonical at its own path", async () => {
    const job = await saveJob(ROLE, BY);
    expect(await generateMetadata(props({ slug: job.slug }))).toEqual(pageMeta({ title: `${ROLE.title} · Careers`, description: ROLE.summary, path: hrefOf(job) }));
  });

  it("describes a role that has no summary by its title and the firm's name", async () => {
    const job = await saveJob({ ...ROLE, summary: "" }, BY);
    const meta = await generateMetadata(props({ slug: job.slug }));
    expect(meta.description).toBe(`${ROLE.title} at ${SITE_NAME}.`);
  });

  it.each([
    ["an unknown slug", null],
    ["a draft", "draft"],
    ["a closed role", "closed"],
  ])("is not found for %s, and gives it no metadata", async (_name, status) => {
    const slug = status ? (await saveJob({ ...ROLE, status }, BY)).slug : "no-such-role";
    await expect(JobPage(props({ slug }))).rejects.toThrow("NEXT_NOT_FOUND");
    expect(await generateMetadata(props({ slug }))).toEqual({});
  });
});
