import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CaseStudies } from "@/components/insights/CaseStudies";
import { DEFAULTS, type InsightsContent } from "@/lib/content/defaults";
import { stubGtag } from "../helpers";
import { isPublicFile } from "../../app/pages/_kit";

const vercel = vi.hoisted(() => ({ track: vi.fn() }));
vi.mock("@vercel/analytics", () => ({ track: vercel.track }));

const base = DEFAULTS.insights.cases;
type Item = InsightsContent["cases"]["items"][number];
const item = (over: Partial<Item>): Item => ({ ...base.items[0], ...over });

const cases = (items: Item[]): InsightsContent["cases"] => ({ ...base, items });

describe("CaseStudies", () => {
  it("ships a cover and a PDF for each case study, and no cover is a photo of people", () => {
    for (const it of base.items) {
      expect(isPublicFile(it.cover), it.cover).toBe(true);
      expect(isPublicFile(it.url), it.url).toBe(true);
      // Mike, 17 Dec 2026: a drawing, not a real photo. The photos of
      // sessions live in /testimonials
      expect(it.cover.startsWith("/testimonials/"), it.cover).toBe(false);
    }
  });

  it("renders a card for each case study that has a file, the whole card the download", () => {
    const items = [item({ slug: "one", title: "First study", tag: "Tag one", line: "Line one", url: "/files/one.pdf" }), item({ slug: "two", title: "Second study", tag: "Tag two", line: "", url: "/files/two.pdf" })];
    render(<CaseStudies c={cases(items)} />);
    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(2);
    expect(links[0]).toHaveAttribute("href", "/download/one");
    expect(links[0]).toHaveAttribute("target", "_blank");
    expect(links[0]).toHaveAttribute("rel", "noopener");
    expect(links[0]).toHaveTextContent("Tag one");
    expect(links[0]).toHaveTextContent("First study");
    expect(links[0]).toHaveTextContent("Line one");
    expect(links[0]).toHaveTextContent(base.cta);
    expect(links[1]).toHaveAttribute("href", "/download/two");
    expect(links[1].querySelector(".ins-case-line")).not.toBeInTheDocument();
  });

  it("leaves out a case study with no file", () => {
    render(<CaseStudies c={cases([item({ slug: "one", title: "First study", url: "/files/one.pdf" }), item({ slug: "none", title: "No file yet", url: "" })])} />);
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.queryByText("No file yet")).not.toBeInTheDocument();
  });

  it("shows the cover when there is one, as decoration", () => {
    const { container, rerender } = render(<CaseStudies c={cases([item({ slug: "one", url: "/f.pdf", cover: "/covers/one.jpg" })])} />);
    expect(container.querySelector("img")).toHaveAttribute("src", "/covers/one.jpg");
    expect(container.querySelector("img")).toHaveAttribute("alt", "");
    rerender(<CaseStudies c={cases([item({ slug: "one", url: "/f.pdf", cover: "" })])} />);
    expect(container.querySelector("img")).not.toBeInTheDocument();
  });

  it("counts a download with GA4 and with Vercel, naming the file", () => {
    const gtag = stubGtag();
    vercel.track.mockClear();
    render(<CaseStudies c={cases([item({ slug: "one", title: "First study", url: "/f.pdf" })])} />);
    const link = screen.getByRole("link");
    link.addEventListener("click", (e) => e.preventDefault());
    fireEvent.click(link);
    expect(gtag).toHaveBeenCalledTimes(1);
    expect(gtag).toHaveBeenCalledWith("event", "case_study_download", undefined);
    expect(vercel.track).toHaveBeenCalledTimes(1);
    expect(vercel.track).toHaveBeenCalledWith("case_study_download", { file: "one" });
  });

  it("renders every default case study that has a file", () => {
    render(<CaseStudies c={base} />);
    const withFile = base.items.filter((it) => it.url);
    expect(screen.queryAllByRole("link").map((a) => a.getAttribute("href"))).toEqual(withFile.map((it) => `/download/${it.slug}`));
  });
});
