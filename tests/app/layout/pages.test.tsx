import "../pages/_mocks";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Frame, Page, type PageCopy } from "@/app/layout/pages";
import { SitePage } from "@/components/site/Site";
import { DEFAULTS } from "@/lib/content/defaults";
import { PAGES, type PageId } from "@/lib/layout";
import { ROUTES, SHOW_CASES, SITE } from "@/lib/site";
import { hrefsIn, isPublicFile, plain, textOf } from "../pages/_kit";

/** src/app/layout/pages.tsx: the pages behind the nav, as <Page id>.
 *  Without content a page shows the defaults; with it, the admin's words. */

const d = DEFAULTS;
const sec = (id: string) => document.querySelector<HTMLElement>(`section#${id}`)!;
const talk = (key: string) => `${ROUTES.contact}?interest=${key}`;
const interests = d.contact.form.interests.map((i) => i.key);

describe("Page", () => {
  it.each([
    ["about", d.about.head.title],
    ["process", d.process.head.title],
    ["solutions", d.solutions.head.title],
    ["contact", d.contact.head.title],
  ] as [PageId, string][])("%s renders from the defaults with one h1, its title", (id, title) => {
    const { container } = render(<Page id={id} />);
    const h1 = container.querySelectorAll("h1");
    expect(h1).toHaveLength(1);
    expect(textOf(h1[0])).toBe(plain(title));
  });

  it.each(["home", "start"] as PageId[])("renders nothing for %s, which has a page of its own", (id) => {
    const { container } = render(<Page id={id} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("knows every page id the layout names", () => {
    for (const p of PAGES) expect(() => render(<Page id={p.id} />).unmount(), p.id).not.toThrow();
  });

  it("shows the admin's words in place of the defaults when it is handed them", () => {
    const content: PageCopy = { about: { ...d.about, head: { ...d.about.head, title: "From the admin", lede: "A lede from the admin." } } };
    const { container } = render(<Page id="about" content={content} />);
    expect(textOf(container.querySelector("h1"))).toBe("From the admin");
    expect(container.querySelector(".lede")).toHaveTextContent("A lede from the admin.");
  });

  it("SitePage is Page with the site's figures switched as the site has them", () => {
    const a = render(<SitePage id="solutions" />);
    const viaSite = a.container.innerHTML;
    a.unmount();
    const b = render(<Page id="solutions" figures={SITE.figures} />);
    expect(b.container.innerHTML).toBe(viaSite);
  });

  it("Frame is a labelled placeholder, tall when asked", () => {
    const { container, rerender } = render(<Frame label="Photo" />);
    expect(container.querySelector(".ph")).toHaveTextContent("Photo");
    expect(container.querySelector(".ph-tall")).toBeNull();
    rerender(<Frame label="Photo" tall />);
    expect(container.querySelector(".ph.ph-tall")).not.toBeNull();
  });
});

describe("About", () => {
  it("shows every member of the team with their role, the photo named for them", () => {
    render(<Page id="about" />);
    const people = [...sec("team").querySelectorAll<HTMLElement>(".L-person")];
    expect(people).toHaveLength(d.about.team.members.length);
    d.about.team.members.forEach((m, i) => {
      expect(textOf(people[i].querySelector(".L-person-name"))).toBe(m.name);
      expect(people[i]).toHaveTextContent(m.role);
      if (m.photo) expect(within(people[i]).getByRole("img")).toHaveAttribute("alt", m.name);
    });
  });

  it("every photo of the team is a file in public/", () => {
    const photos = d.about.team.members.map((m) => m.photo).filter(Boolean);
    expect(photos.length).toBeGreaterThan(0);
    expect(photos.filter((p) => !isPublicFile(p))).toEqual([]);
  });

  it("keeps a whole bio in the page, and opens the rest from a button that says whose it is", () => {
    render(<Page id="about" />);
    const long = d.about.team.members.find((m) => (m.about ?? "").split(/\n\s*\n/).filter((x) => x.trim()).length > 1)!;
    const button = screen.getByRole("button", { name: `${d.global.people.more} about ${long.name}` });
    const bio = document.getElementById(button.getAttribute("aria-controls")!)!;
    const paras = long.about.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
    expect([...bio.querySelectorAll("p")].map((p) => p.textContent)).toEqual(paras);
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(bio.dataset.open).toBeUndefined();
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(button).toHaveTextContent(d.global.people.less);
    expect(bio.dataset.open).toBe("true");
  });

  it("credits Sapien Labs in the body, as a partner, and closes on what SAMUH believes", () => {
    const { container } = render(<Page id="about" />);
    const heads = [...container.querySelectorAll("h2")].map(textOf);
    expect(heads).toEqual([d.about.team.title, d.about.partner.title, d.about.believe.title]);
    expect(container).toHaveTextContent(d.about.partner.p1);
    expect(container).toHaveTextContent(d.about.partner.kicker);
    expect(screen.getByRole("img", { name: "Sapien Labs" })).toBeInTheDocument();
    expect(container).toHaveTextContent(d.about.believe.big);
  });

  it("has no links of its own: the shell carries the way on", () => {
    const { container } = render(<Page id="about" />);
    expect(hrefsIn(container)).toEqual([]);
  });
});

describe("The Science", () => {
  it("has the sections the footer and the nav point into, in the page's order", () => {
    const { container } = render(<Page id="process" />);
    expect([...container.querySelectorAll("section[id]")].map((s) => s.id)).toEqual(["science", "mhq", "research", "sprint", "faq"]);
    expect([...container.querySelectorAll("section")].map((s) => s.getAttribute("data-n"))).toEqual(["01", "02", "03", "04", "05", "06"]);
  });

  it("shows the science's figures and the dimensions of the MHQ, from the content layer", () => {
    render(<Page id="process" />);
    const stats = [...sec("science").querySelectorAll("li")];
    expect(stats.map((li) => textOf(li.querySelector("strong")))).toEqual(d.process.science.stats.map((s) => s.n));
    d.process.science.stats.forEach((s, i) => expect(stats[i]).toHaveTextContent(s.label));
    expect([...sec("mhq").querySelectorAll("dt")].map(textOf)).toEqual(d.process.mhq.items.map((i) => i.name));
  });

  it("names the source under the chart and links the report it comes from", () => {
    render(<Page id="process" />);
    const research = sec("research");
    expect(research.querySelector(".L-chart-source")).toHaveTextContent(d.process.env.source);
    expect(research).toHaveTextContent(d.process.env.chart1Title);
    expect(hrefsIn(research)).toEqual(expect.arrayContaining([d.global.report.pdf, d.global.report.page]));
    // the section's eyebrow already says the research
    expect(research.querySelector(".card-tag")).toBeNull();
  });

  it("asks at the foot of the research: the way in first, then Solutions", () => {
    render(<Page id="process" />);
    const row = sec("research").querySelector(".cta-row")!;
    expect(hrefsIn(row)).toEqual([ROUTES.start, ROUTES.solutions]);
    expect(row).toHaveTextContent(d.process.science.ctaPrimary);
    expect(hrefsIn(sec("sprint"))).toEqual([`${ROUTES.solutions}#sprints`]);
  });

  it("walks the sprint's stages, which are Solutions' own", () => {
    render(<Page id="process" />);
    for (const st of d.solutions.stages.items) expect(sec("sprint")).toHaveTextContent(st.verb);
    const mine = { ...d.solutions.stages, items: d.solutions.stages.items.map((s, i) => (i === 0 ? { ...s, verb: "Renamed" } : s)) };
    render(<Page id="process" content={{ solutions: { ...d.solutions, stages: mine } }} />);
    expect(document.querySelectorAll("section#sprint")[1]).toHaveTextContent("Renamed");
  });

  it("shows every question, the first open", () => {
    render(<Page id="process" />);
    const items = [...sec("faq").querySelectorAll("details")];
    expect(items.map((x) => textOf(x.querySelector("summary span")))).toEqual(d.process.faq.items.map((i) => plain(i.q)));
    expect(items.map((x) => x.open)).toEqual(d.process.faq.items.map((_, i) => i === 0));
  });

  it("leaves the questions out when there are none", () => {
    render(<Page id="process" content={{ process: { ...d.process, faq: { ...d.process.faq, items: [] } } }} />);
    expect(document.querySelector("section#faq")).toBeNull();
  });
});

describe("Solutions", () => {
  it("has a section for every item in the nav's Solutions list", () => {
    render(<Page id="solutions" />);
    for (const id of ["sprints", "platform", "assess", "workshops", "faq"]) expect(sec(id), id).not.toBeNull();
    for (const it of d.home.offer.items) expect(sec(it.hash), it.hash).not.toBeNull();
  });

  it("opens on the free LeadQ ask, to Contact with LeadQ picked", () => {
    const { container } = render(<Page id="solutions" />);
    const ask = container.querySelector(".L-head-ask")!;
    expect(ask).toHaveTextContent(d.solutions.head.ctaLine);
    expect(within(ask as HTMLElement).getByRole("link")).toHaveAttribute("href", talk("leadq"));
    expect(interests).toContain("leadq");
  });

  it("every ask on the page goes to Contact, with an interest the form knows", () => {
    const { container } = render(<Page id="solutions" />);
    const links = hrefsIn(container);
    expect(links.length).toBeGreaterThan(0);
    for (const href of links) {
      const u = new URL(href, "https://test.invalid");
      expect(u.pathname, href).toBe(ROUTES.contact);
      const key = u.searchParams.get("interest");
      if (key !== null) expect(interests, href).toContain(key);
    }
    expect(links).toEqual(expect.arrayContaining([talk("executive-sprints"), talk("orgq"), talk("workshops")]));
  });

  it("names the sprint and what it includes, and walks its stages", () => {
    render(<Page id="solutions" />);
    const sprints = sec("sprints");
    expect(within(sprints).getByRole("heading", { level: 2 })).toHaveTextContent(d.solutions.exec.name);
    expect(sprints).toHaveTextContent(d.solutions.exec.who);
    expect(sprints).toHaveTextContent(d.solutions.exec.get);
    expect(sprints).toHaveTextContent(`${d.solutions.exec.includesLabel}${d.solutions.exec.includes}`);
    for (const st of d.solutions.stages.items) expect(sprints).toHaveTextContent(st.verb);
    expect(document.getElementById("how")!.style.getPropertyValue("--stages")).toBe(String(d.solutions.stages.items.length));
  });

  it("keeps the three client cases off the page until they are cleared", () => {
    expect(SHOW_CASES).toBe(false);
    const { container } = render(<Page id="solutions" />);
    expect(container).not.toHaveTextContent(d.solutions.cases.title);
    for (const c of d.solutions.cases.items) expect(container).not.toHaveTextContent(c.who);
  });

  describe("the delivery options, as tabs", () => {
    const tiers = d.solutions.tiers.items;
    const list = () => screen.getByRole("tablist", { name: d.solutions.tiers.kicker });

    it("has a tab and a panel for each, every panel in the page and one shown", () => {
      render(<Page id="solutions" />);
      const tabs = within(list()).getAllByRole("tab");
      expect(tabs.map((t) => textOf(t))).toEqual(tiers.map((t) => t.name));
      tabs.forEach((tab, i) => {
        const panel = document.getElementById(tab.getAttribute("aria-controls")!)!;
        expect(panel).toHaveAttribute("role", "tabpanel");
        expect(panel.getAttribute("aria-labelledby")).toBe(tab.id);
        expect(panel.hidden).toBe(i !== 0);
        expect(panel).toHaveTextContent(tiers[i].who);
      });
      expect(tabs.map((t) => t.getAttribute("aria-selected"))).toEqual(tiers.map((_, i) => String(i === 0)));
      expect(tabs.map((t) => t.tabIndex)).toEqual(tiers.map((_, i) => (i === 0 ? 0 : -1)));
    });

    it("moves along the row with the arrow keys, round the ends, and focus follows", () => {
      render(<Page id="solutions" />);
      const tabs = within(list()).getAllByRole("tab");
      fireEvent.keyDown(tabs[0], { key: "ArrowLeft" });
      expect(tabs.at(-1)).toHaveAttribute("aria-selected", "true");
      expect(tabs.at(-1)).toHaveFocus();
      fireEvent.keyDown(tabs.at(-1)!, { key: "ArrowRight" });
      expect(tabs[0]).toHaveAttribute("aria-selected", "true");
      expect(document.getElementById("tier-panel-0")!.hidden).toBe(false);
    });
  });

  describe("the assessments, as tabs", () => {
    const items = d.solutions.assess.items;

    it("has a tab for each, under the id the site links to, with its price and who it is for", () => {
      render(<Page id="solutions" />);
      const tabs = within(screen.getByRole("tablist", { name: d.solutions.assess.kicker })).getAllByRole("tab");
      expect(tabs.map((t) => t.id)).toEqual(items.map((it) => it.door));
      items.forEach((it, i) => {
        const panel = document.getElementById(tabs[i].getAttribute("aria-controls")!)!;
        expect(panel.querySelector(".L-panel-price")).toHaveTextContent(it.price);
        expect(panel).toHaveTextContent(it.who);
        expect(panel.getAttribute("aria-labelledby")).toBe(it.door);
      });
    });

    it("sends OrgQ to Contact with OrgQ picked, and the others to Contact", () => {
      render(<Page id="solutions" />);
      items.forEach((it, i) => {
        const panel = document.getElementById(`assess-panel-${i}`)!;
        expect(hrefsIn(panel), it.door).toEqual([it.door === "orgq" ? talk("orgq") : ROUTES.contact]);
      });
    });

    it("never calls the free assessment validated, scientific or diagnostic", () => {
      render(<Page id="solutions" />);
      const leadq = document.getElementById(`assess-panel-${items.findIndex((it) => it.door === "leadq")}`)!;
      expect(leadq.textContent).not.toMatch(/validated|diagnos/i);
    });
  });

  it("lists the keynote and workshop formats, with the ask", () => {
    render(<Page id="solutions" />);
    const el = sec("workshops");
    expect([...el.querySelectorAll("dt")].map(textOf)).toEqual(d.solutions.workshops.formats.map((f) => f.name));
    expect(hrefsIn(el)).toEqual([talk("workshops")]);
  });

  // BUG: "Delivery Options" has no title in the defaults
  // (solutions.tiers.title is "" in src/lib/content/defaults.ts, and the
  // admin's field says "Leave empty for none", src/lib/content/schema.ts:111),
  // but the section still renders its heading (src/app/layout/pages.tsx:79,
  // from the Sec at pages.tsx:461), so /solutions ships an empty <h2>. A
  // screen reader lists a heading with no name. Kept failing-on-purpose.
  it.fails("has no empty heading", () => {
    const { container } = render(<Page id="solutions" />);
    expect([...container.querySelectorAll("h1, h2, h3")].filter((x) => !textOf(x)).map((x) => x.closest("section")?.id)).toEqual([]);
  });
});

describe("Contact", () => {
  it("is the call back form under the page's h1, then the free assessment's email box", () => {
    const { container } = render(<Page id="contact" />);
    expect(container.querySelector("h1")!.closest("section")).toHaveClass("contact-sec");
    const assess = sec("assess");
    expect(within(assess).getByRole("heading", { level: 2 })).toHaveTextContent(d.contact.assess.title);
    expect(assess).toHaveTextContent(d.contact.assess.line);
    expect(within(assess).getByRole("button", { name: new RegExp(d.start.form.button) })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: new RegExp(d.contact.form.button) })).toBeInTheDocument();
  });

  it("offers every interest the content layer lists", () => {
    const { container } = render(<Page id="contact" />);
    for (const i of d.contact.form.interests) expect(container, i.key).toHaveTextContent(i.label);
  });

  it("uses the admin's words for the form and the email box", () => {
    const content: PageCopy = {
      contact: { ...d.contact, form: { ...d.contact.form, button: "Call me" } },
      start: { ...d.start, form: { ...d.start.form, button: "Send my link" } },
    };
    render(<Page id="contact" content={content} />);
    expect(screen.getByRole("button", { name: /Call me/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Send my link/ })).toBeInTheDocument();
  });
});

describe("the Insights mock in pages.tsx", () => {
  // <Page id="insights"> is the layout tool's stand-in from before the real
  // /insights page (src/app/(site)/insights/page.tsx). No route renders it.

  it("still renders, with one h1", () => {
    const { container } = render(<Page id="insights" />);
    expect(container.querySelectorAll("h1")).toHaveLength(1);
  });

  // BROKEN RULE: its "Read the report" is href="#" with a click handler
  // that only cancels the click (src/app/layout/pages.tsx:629), which
  // CLAUDE.md forbids ("No href="#" with a click handler"). It is dead
  // code today, so no visitor meets it; kept failing-on-purpose so it is
  // fixed or deleted before anything renders it.
  it.fails("has no href=\"#\"", () => {
    const { container } = render(<Page id="insights" />);
    expect(hrefsIn(container)).not.toContain("#");
  });
});
