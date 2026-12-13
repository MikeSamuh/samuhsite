import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { fill, lines, mark } from "@/lib/content/shared";

describe("fill", () => {
  it("puts each value where its {name} is, every time it appears", () => {
    expect(fill("Step {n} of {total}, {n} done", { n: 2, total: 3 })).toBe("Step 2 of 3, 2 done");
    expect(fill("Sent to {email}", { email: "ada@example.com" })).toBe("Sent to ada@example.com");
  });

  it("leaves a placeholder it has no value for as it is", () => {
    expect(fill("{n} of {total}", { n: 1 })).toBe("1 of {total}");
    expect(fill("no placeholders", { n: 1 })).toBe("no placeholders");
  });

  it("fills with a zero or an empty value", () => {
    expect(fill("{n} roles{s}", { n: 0, s: "" })).toBe("0 roles");
  });

  it("reads only {word}: letters, digits and underscores", () => {
    expect(fill("{a b} {a-b} {} {a_1}", { "a b": "x", "a-b": "x", "": "x", a_1: "y" })).toBe("{a b} {a-b} {} y");
  });

  // Current behaviour, and a small trap (src/lib/content/shared.tsx, fill):
  // the look-up is `k in values`, which also finds what every object
  // inherits, so {constructor} or {toString} in copy is replaced by a
  // function's source instead of being left alone.
  it("replaces a placeholder named after a built-in property", () => {
    expect(fill("{toString}", {})).not.toBe("{toString}");
  });
});

describe("lines", () => {
  it("is the text alone when it is one line", () => {
    expect(lines("One line")).toEqual(["One line"]);
    expect(lines("")).toEqual([""]);
  });

  it("puts a line break between the lines, and keeps an empty line", () => {
    const { container } = render(<p>{lines("In partnership with\nSapien Labs")}</p>);
    expect(container.innerHTML).toBe("<p>In partnership with<br>Sapien Labs</p>");
    const blank = render(<p>{lines("a\n\nb")}</p>);
    expect(blank.container.querySelectorAll("br")).toHaveLength(2);
    expect(blank.container.textContent).toBe("ab");
  });
});

describe("mark", () => {
  const html = (text: string, a?: string, b?: string) => render(<p>{mark(text, a, b)}</p>).container.querySelector("p")?.innerHTML;

  it("leaves plain text alone", () => {
    expect(html("Plain words.", "pink")).toBe("Plain words.");
  });

  it("turns *words* into an em with the class given", () => {
    expect(html("High *performance* without the *cost*.", "pink")).toBe('High <em class="pink">performance</em> without the <em class="pink">cost</em>.');
  });

  it("gives the em no class when none is given", () => {
    expect(html("A *word*")).toBe("A <em>word</em>");
  });

  it("leaves ~words~ alone unless a second class is given", () => {
    expect(html("A ~word~ and a *word*", "pink")).toBe('A ~word~ and a <em class="pink">word</em>');
  });

  it("turns ~words~ into an em with the second class", () => {
    expect(html("A ~word~ and a *word*", "pink", "cyan")).toBe('A <em class="cyan">word</em> and a <em class="pink">word</em>');
  });

  it("leaves a marker with no partner, or with nothing inside, as it is", () => {
    expect(html("5 * 3 and a ~ b", "pink", "cyan")).toBe("5 * 3 and a ~ b");
    expect(html("** and ~~", "pink", "cyan")).toBe("** and ~~");
  });

  it("parses nothing else: HTML in the text stays text", () => {
    expect(html("<b>bold</b> **two**", "pink")).toBe('&lt;b&gt;bold&lt;/b&gt; *<em class="pink">two</em>*');
  });

  it("gives every part a place in the list, the marked ones as elements", () => {
    const parts = mark("a *b* c", "pink");
    expect(parts).toHaveLength(3);
    expect(parts[0]).toBe("a ");
    expect(parts[2]).toBe(" c");
  });
});
