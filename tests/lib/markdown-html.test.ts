import { describe, expect, it } from "vitest";
import { markdownToHtml } from "@/lib/markdown-html";

describe("markdownToHtml", () => {
  it("gives nothing for nothing", () => {
    expect(markdownToHtml("")).toBe("");
    expect(markdownToHtml("\n\n\n  \n\n")).toBe("");
  });

  it("turns ## and ### into h2 and h3", () => {
    expect(markdownToHtml("## From Rahul")).toBe("<h2>From Rahul</h2>");
    expect(markdownToHtml("### A smaller head")).toBe("<h3>A smaller head</h3>");
  });

  it("leaves # and #### as paragraphs: only two levels of heading exist", () => {
    expect(markdownToHtml("# Title")).toBe("<p># Title</p>");
    expect(markdownToHtml("#### Deep")).toBe("<p>#### Deep</p>");
  });

  it("joins a paragraph's lines with a space", () => {
    expect(markdownToHtml("one\ntwo\nthree")).toBe("<p>one two three</p>");
  });

  it("separates blocks at blank lines and joins the HTML with a newline", () => {
    expect(markdownToHtml("## Head\n\nFirst.\n\n\n\nSecond.")).toBe("<h2>Head</h2>\n<p>First.</p>\n<p>Second.</p>");
  });

  it("turns a block of - lines into a list", () => {
    expect(markdownToHtml("- one\n- two")).toBe("<ul><li><p>one</p></li><li><p>two</p></li></ul>");
  });

  it("turns a block of numbered lines into an ordered list, whatever the numbers", () => {
    expect(markdownToHtml("1. one\n2. two\n10. ten")).toBe("<ol><li><p>one</p></li><li><p>two</p></li><li><p>ten</p></li></ol>");
  });

  it("treats a block that is only partly a list as a paragraph", () => {
    expect(markdownToHtml("- one\ntwo")).toBe("<p>- one two</p>");
    expect(markdownToHtml("1. one\n- two")).toBe("<p>1. one - two</p>");
  });

  it("marks **bold** and *italic*, in paragraphs, headings and lists", () => {
    expect(markdownToHtml("a **b** and *c*")).toBe("<p>a <strong>b</strong> and <em>c</em></p>");
    expect(markdownToHtml("## The *one* thing")).toBe("<h2>The <em>one</em> thing</h2>");
    expect(markdownToHtml("- **one**")).toBe("<ul><li><p><strong>one</strong></p></li></ul>");
  });

  it("escapes HTML before it marks anything", () => {
    expect(markdownToHtml('<script>alert("x")</script> & **a < b**')).toBe(
      "<p>&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; <strong>a &lt; b</strong></p>",
    );
  });

  it("drops the <Transcript /> tag and the heading that introduced it", () => {
    expect(markdownToHtml('Body.\n\n## Transcript\n\n<Transcript src="transcripts/episode-01.srt" />')).toBe("<p>Body.</p>");
    expect(markdownToHtml("## Transcript  ")).toBe("");
    expect(markdownToHtml("Before <Transcript /> after")).toBe("<p>Before  after</p>");
  });

  it("keeps a heading that only mentions the transcript", () => {
    expect(markdownToHtml("## Transcript notes")).toBe("<h2>Transcript notes</h2>");
  });

  // Current behaviour, not a promise: a heading is only seen when it is a
  // block of its own. With one newline before the text under it, the two
  // become one paragraph and the ## shows.
  it("reads a heading with text straight under it as one paragraph", () => {
    expect(markdownToHtml("## Head\nText under it.")).toBe("<p>## Head Text under it.</p>");
  });
});
