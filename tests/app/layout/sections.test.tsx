import "../pages/_mocks";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { media } from "../../setup/dom";
import {
  ARCHETYPES, Carousel, CardDeck, Dictionary, FAQ, Footer, Head, HeroVideo, MetaphorGallery, Nav, QUOTES, ReportCard, Reveal, Rotator, Section,
  quotesOf, rich, type NavProps,
} from "@/app/layout/sections";
import { TEAM_SIZE } from "@/components/teamq-teaser/model";
import { DEFAULTS, type GlobalContent, type HomeContent } from "@/lib/content/defaults";
import { PAGES, SECTIONS, type SectionId } from "@/lib/layout";
import { REPORT } from "@/lib/report";
import { CAREERS_LIVE, CAREERS_PATH, NAV_MENUS, ROUTES, SITE, TEAMQ_PATH, navHref } from "@/lib/site";
import { hrefsIn, isPublicFile, plain, textOf } from "../pages/_kit";

/** src/app/layout/sections.tsx: the nav, the footer and the home's
 *  sections. Words asserted are DEFAULTS', routes are ROUTES'. */

const g = DEFAULTS.global;
const h = DEFAULTS.home;
const def = (id: SectionId) => SECTIONS.find((s) => s.id === id)!;
const section = (id: SectionId) => document.querySelector<HTMLElement>(`section#${id}`)!;
const navProps: NavProps = { page: "home", menu: false, explore: false, ...SITE.nav };
const REDUCED = "(prefers-reduced-motion: reduce)";

describe("rich()", () => {
  it("sets *words* in the primary and ~words~ in the secondary, and leaves the rest as text", () => {
    const { container } = render(<p>{rich("plain *first* and ~second~ end")}</p>);
    expect(textOf(container.querySelector("em.L-hl"))).toBe("first");
    expect(textOf(container.querySelector("em.L-hl-2"))).toBe("second");
    expect(container.querySelector("p")!.textContent).toBe("plain first and second end");
  });

  it("leaves a line with no markers alone", () => {
    const { container } = render(<p>{rich("no markers here")}</p>);
    expect(container.querySelector("em")).toBeNull();
    expect(container).toHaveTextContent("no markers here");
  });
});

describe("Head", () => {
  it("shows the section's number on two digits, its eyebrow, its title as an h2 and its line", () => {
    const { container } = render(<Head def={{ ...def("faq"), n: 7, kicker: "Eyebrow", title: "The title", sub: "A *line*" }} />);
    expect(textOf(container.querySelector(".L-n"))).toBe("07");
    expect(textOf(container.querySelector(".eyebrow"))).toBe("Eyebrow");
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("The title");
    expect(textOf(container.querySelector(".L-sub em"))).toBe("line");
  });

  it("leaves the eyebrow and the line out when the section has none", () => {
    const { container } = render(<Head def={{ ...def("faq"), kicker: undefined, sub: undefined }} />);
    expect(container.querySelector(".eyebrow")).toBeNull();
    expect(container.querySelector(".L-sub")).toBeNull();
  });
});

describe("Nav", () => {
  const primary = () => screen.getByRole("navigation", { name: "Primary" });
  const order = SITE.nav!.links!;

  it("links the site's pages in the site's order, by the admin's names, each to its route", () => {
    render(<Nav {...navProps} />);
    const links = [...primary().querySelectorAll<HTMLAnchorElement>(":scope > a, :scope > .L-drop > a")];
    expect(links.map((a) => a.getAttribute("href"))).toEqual(order.map((id) => ROUTES[id]));
    expect(links.map(textOf)).toEqual(order.map((id) => (g.nav as Record<string, string>)[id]));
  });

  it("falls back to every nav page but the home when no order is given", () => {
    render(<Nav page="home" menu={false} explore={false} />);
    const links = [...primary().querySelectorAll<HTMLAnchorElement>(":scope > a, :scope > .L-drop > a")];
    expect(links.map((a) => a.getAttribute("href"))).toEqual(PAGES.filter((p) => p.nav && p.id !== "home").map((p) => ROUTES[p.id]));
  });

  it("marks only the current page", () => {
    render(<Nav {...navProps} page="insights" />);
    expect([...primary().querySelectorAll('[aria-current="page"]')].map((a) => a.getAttribute("href"))).toEqual([ROUTES.insights]);
  });

  it("links the mark to the home and the button to Contact, in the admin's words", () => {
    const { container } = render(<Nav {...navProps} />);
    expect(container.querySelector("a.nav-logo")).toHaveAttribute("href", ROUTES.home);
    expect(container.querySelector("a.nav-logo img[alt='SAMUH']")).toHaveAttribute("src", "/samuh-logo.png");
    const cta = container.querySelector("a.L-cta")!;
    expect(cta).toHaveAttribute("href", ROUTES.contact);
    expect(cta).toHaveTextContent(g.brand.navCta);
    for (const line of g.brand.partnerLine.split("\n")) expect(container.querySelector(".L-brand-partner")).toHaveTextContent(line);
  });

  it("puts every list in NAV_MENUS under its page, as real links, closed until asked for", () => {
    render(<Nav {...navProps} />);
    const menus = Object.entries(NAV_MENUS).filter(([id]) => order.includes(id as (typeof order)[number]));
    expect(menus.length).toBeGreaterThan(0);
    for (const [id, items] of menus) {
      const list = document.getElementById(`L-drop-${id}`)!;
      expect(list).not.toBeVisible();
      expect(hrefsIn(list)).toEqual(items!.map(navHref));
      for (const href of hrefsIn(list)) expect(href.startsWith(`${ROUTES[id as keyof typeof ROUTES]}#`), href).toBe(true);
    }
  });

  it("opens a list from its chevron button, one at a time, and says so to assistive tech", () => {
    render(<Nav {...navProps} />);
    const [first, second] = Object.keys(NAV_MENUS).filter((id) => order.includes(id as (typeof order)[number]));
    const button = (id: string) => document.querySelector<HTMLButtonElement>(`button[aria-controls="L-drop-${id}"]`)!;
    expect(button(first)).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(button(first));
    expect(button(first)).toHaveAttribute("aria-expanded", "true");
    expect(document.getElementById(`L-drop-${first}`)).toBeVisible();
    fireEvent.click(button(second));
    expect(button(first)).toHaveAttribute("aria-expanded", "false");
    expect(document.getElementById(`L-drop-${second}`)).toBeVisible();
    fireEvent.click(button(second));
    expect(document.getElementById(`L-drop-${second}`)).not.toBeVisible();
  });

  it("closes an open list on Escape and gives focus back to its button", () => {
    render(<Nav {...navProps} />);
    const id = Object.keys(NAV_MENUS)[0];
    const button = document.querySelector<HTMLButtonElement>(`button[aria-controls="L-drop-${id}"]`)!;
    fireEvent.click(button);
    fireEvent.keyDown(document.getElementById(`L-drop-${id}`)!, { key: "Escape" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveFocus();
  });

  it("opens the full menu from the burger: the home, every page and every list, and holds the page still", () => {
    const { container } = render(<Nav {...navProps} />);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(container.querySelector("button.L-burger")!);
    const dialog = screen.getByRole("dialog", { name: "Site menu" });
    const full = within(dialog).getByRole("navigation", { name: "Full menu" });
    const expected = [ROUTES.home, ...order.flatMap((id) => [ROUTES[id], ...(NAV_MENUS[id] ?? []).map(navHref)])];
    expect(hrefsIn(full)).toEqual(expected);
    expect(within(full).getByRole("link", { name: g.nav.home })).toHaveAttribute("aria-current", "page");
    expect(document.documentElement.style.overflow).toBe("hidden");
    fireEvent.click(within(dialog).getByRole("button", { name: "Close menu" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.documentElement.style.overflow).toBe("");
  });

  it("closes the full menu when one of its links is followed", () => {
    const { container } = render(<Nav {...navProps} />);
    fireEvent.click(container.querySelector("button.L-burger")!);
    const full = screen.getByRole("navigation", { name: "Full menu" });
    // jsdom cannot follow a link; the click's own handler is what is tested
    document.addEventListener("click", (e) => e.preventDefault(), { once: true });
    fireEvent.click(full.querySelector(`a[href="${ROUTES.about}"]`)!);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("uses the admin's names once they are saved", () => {
    const content: GlobalContent = { ...g, nav: { ...g.nav, about: "Who we are", sprints: "Sprints, renamed" }, brand: { ...g.brand, navCta: "Call us" } };
    const { container } = render(<Nav {...navProps} content={content} />);
    expect(primary().querySelector(`a[href="${ROUTES.about}"]`)).toHaveTextContent("Who we are");
    expect(document.getElementById("L-drop-solutions")!.querySelector(`a[href="${ROUTES.solutions}#sprints"]`)!.textContent).toBe("Sprints, renamed");
    expect(container.querySelector("a.L-cta")).toHaveTextContent("Call us");
  });

  it("publishes its own height for what sticks below it, and takes it back on the way out", () => {
    const { unmount } = render(<Nav {...navProps} />);
    expect(document.documentElement.style.getPropertyValue("--nav-h")).toMatch(/px$/);
    unmount();
    expect(document.documentElement.style.getPropertyValue("--nav-h")).toBe("0px");
  });
});

describe("Footer", () => {
  it("links every page the site has, each to its route", () => {
    const { container } = render(<Footer />);
    const company = screen.getByRole("navigation", { name: g.footer.companyHeading });
    expect(hrefsIn(company)).toEqual([ROUTES.about, ROUTES.process, ROUTES.solutions, ...(CAREERS_LIVE ? [CAREERS_PATH] : []), ROUTES.contact]);
    const resources = screen.getByRole("navigation", { name: g.footer.resourcesHeading });
    expect(hrefsIn(resources)).toEqual([ROUTES.insights, TEAMQ_PATH, g.report.page, g.footer.youtubeUrl]);
    expect(container.querySelector("a.L-foot-logo")).toHaveAttribute("href", ROUTES.home);
    expect(screen.getByRole("link", { name: g.footer.bookCall })).toHaveAttribute("href", ROUTES.contact);
  });

  it("links the three policies, by the admin's names", () => {
    render(<Footer />);
    const legal = screen.getByRole("navigation", { name: "Legal" });
    expect(within(legal).getByRole("link", { name: g.footer.privacy })).toHaveAttribute("href", "/privacy");
    expect(within(legal).getByRole("link", { name: g.footer.terms })).toHaveAttribute("href", "/terms");
    expect(within(legal).getByRole("link", { name: g.footer.cookies })).toHaveAttribute("href", "/cookies");
  });

  it("opens every link out of the site in a new tab, without handing over the opener", () => {
    const { container } = render(<Footer />);
    const out = [...container.querySelectorAll<HTMLAnchorElement>('a[href^="http"]')];
    expect(out.length).toBeGreaterThan(0);
    for (const a of out) {
      expect(a, a.href).toHaveAttribute("target", "_blank");
      expect(a.getAttribute("rel"), a.href).toContain("noopener");
    }
  });

  it("shows the phone as written and dials it as digits", () => {
    render(<Footer />);
    const phone = screen.getByRole("link", { name: g.contact.phone });
    expect(phone).toHaveAttribute("href", `tel:${g.contact.phone.replace(/[^+\d]/g, "")}`);
    expect(phone.getAttribute("href")).toMatch(/^tel:\+\d+$/);
    // in parentheses, in one box with the number so it can sit centred under it
    expect(document.querySelector(".L-foot-vanity")?.textContent).toBe(`(${g.contact.vanity})`);
    expect(document.querySelector(".L-foot-vanity")?.parentElement).toBe(document.querySelector(".L-foot-phone"));
    expect(document.querySelector(".L-foot-phone a")).toHaveAttribute("href", `tel:${g.contact.phone.replace(/[^+\d]/g, "")}`);
  });

  it("does not double parentheses an editor typed round the lettered number, and shows none when it is empty", () => {
    const { container, rerender } = render(<Footer content={{ ...g, contact: { ...g.contact, vanity: "(1 MIND)" } }} />);
    expect(container.querySelector(".L-foot-vanity")?.textContent).toBe("(1 MIND)");
    rerender(<Footer content={{ ...g, contact: { ...g.contact, vanity: "" } }} />);
    expect(container.querySelector(".L-foot-vanity")).toBeNull();
    expect(container.querySelector(".L-foot-phone a")).not.toBeNull();
  });

  it("leaves a visible TODO(content), not a guess, where a contact detail is missing", () => {
    const { container } = render(<Footer content={{ ...g, contact: { ...g.contact, phone: "" } }} />);
    const todo = container.querySelector(".L-foot-todo")!;
    expect(todo).toBeVisible();
    expect(todo).toHaveTextContent("TODO(content)");
    expect(container.querySelector('a[href^="tel:"]')).toBeNull();
  });

  it("shows the line, the rights line with this year, and the about line only when there is one", () => {
    const { container, rerender } = render(<Footer />);
    expect(container.querySelector(".L-foot-line")).toHaveTextContent(plain(g.footer.line));
    expect(container.querySelector(".L-foot-base")).toHaveTextContent(`© ${new Date().getFullYear()} SAMUH. ${g.footer.rights}`);
    expect(container.querySelector(".L-foot-about")).toBeNull();
    rerender(<Footer content={{ ...g, footer: { ...g.footer, about: "About, from the admin." } }} />);
    expect(container.querySelector(".L-foot-about")).toHaveTextContent("About, from the admin.");
  });

  it("goes back to the top through a real fragment link, scrolled smoothly when scripts run", () => {
    render(<Footer />);
    const top = screen.getByRole("link", { name: new RegExp(g.footer.backToTop) });
    expect(top).toHaveAttribute("href", "#top");
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    expect(fireEvent.click(top)).toBe(false);
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "smooth" });
  });

  it("gives the two logos their names as alt text", () => {
    const { container } = render(<Footer />);
    expect([...container.querySelectorAll("img")].map((i) => i.getAttribute("alt"))).toEqual(["SAMUH", "Sapien Labs"]);
  });
});

describe("ReportCard", () => {
  it("links the report's PDF and its page on sapienlabs.org, with the admin's words", () => {
    const { container } = render(<ReportCard />);
    expect(hrefsIn(container)).toEqual([g.report.pdf, g.report.pdf, g.report.page]);
    expect(container).toHaveTextContent(g.report.line);
    expect(container.querySelector(".card-tag")).toHaveTextContent(g.report.tag);
    expect(screen.getByRole("link", { name: `${REPORT.title}, PDF` })).toHaveAttribute("href", g.report.pdf);
    expect(container.querySelector("img")).toHaveAttribute("src", REPORT.cover);
    expect(isPublicFile(REPORT.cover)).toBe(true);
  });

  it("can show the download alone, and drop its tag", () => {
    const { container } = render(<ReportCard onlyDownload noTag />);
    expect(hrefsIn(container)).toEqual([g.report.pdf, g.report.pdf]);
    expect(container.querySelector(".card-tag")).toBeNull();
  });
});

describe("the home's sections", () => {
  const content = { home: h, global: g };

  it("each section the site shows renders under its own id, with its number", () => {
    for (const id of SITE.order!) {
      const d = def(id);
      const { unmount } = render(<Section def={d} variant={SITE.layout.sections[id]} copy={SITE.copy} content={content} />);
      const el = section(id);
      expect(el, id).not.toBeNull();
      expect(el.dataset.n, id).toBe(String(d.n).padStart(2, "0"));
      expect(el.dataset.v, id).toBe(SITE.layout.sections[id].replace(`${id}-`, ""));
      unmount();
    }
  });

  it("every section renders in every variant the layout tool offers, with the code's own copy", () => {
    const rendered: string[] = [];
    for (const d of SECTIONS) {
      for (const v of d.variants) {
        const { unmount } = render(<Section def={d} variant={v.id} />);
        expect(section(d.id), v.id).not.toBeNull();
        rendered.push(v.id);
        unmount();
      }
    }
    expect(rendered).toHaveLength(SECTIONS.reduce((n, d) => n + d.variants.length, 0));
  });

  it("only the hero carries an h1, and it is the admin's headline", () => {
    for (const d of SECTIONS) {
      const { container, unmount } = render(<Section def={d} variant={d.variants[0].id} copy={SITE.copy} content={content} />);
      const h1 = container.querySelectorAll("h1");
      expect(h1.length, d.id).toBe(d.id === "hero" ? 1 : 0);
      if (d.id === "hero") expect(textOf(h1[0])).toBe(plain(h.hero.title));
      unmount();
    }
  });

  describe("hero", () => {
    it("on the site: the headline alone, no eyebrow, no buttons, no film", () => {
      render(<Section def={def("hero")} variant={SITE.layout.sections.hero} copy={SITE.copy} content={content} />);
      const el = section("hero");
      expect(el.querySelector(".eyebrow")).toBeNull();
      expect(el.querySelector(".cta-row")).toBeNull();
      expect(el.querySelector("video")).toBeNull();
      expect(el.querySelector(".lede")).toHaveTextContent(h.hero.lede);
    });

    it("with its buttons: Get started goes to the way in, Talk to us to Contact", () => {
      render(<Section def={def("hero")} variant="hero-split" content={content} />);
      const el = section("hero");
      expect(textOf(el.querySelector(".eyebrow"))).toBe(h.hero.eyebrow);
      expect(within(el).getByRole("link", { name: new RegExp(h.hero.ctaPrimary) })).toHaveAttribute("href", ROUTES.start);
      expect(within(el).getByRole("link", { name: h.hero.ctaSecondary })).toHaveAttribute("href", ROUTES.contact);
    });

    it("drops the lede when the admin leaves it empty", () => {
      render(<Section def={def("hero")} variant="hero-split" content={{ global: g, home: { ...h, hero: { ...h.hero, lede: "" } } }} />);
      expect(section("hero").querySelector(".lede")).toBeNull();
    });
  });

  describe("thesis and meaning", () => {
    it("shows the admin's thesis, coloured by its markers, with the partner line unless it is switched off", () => {
      const home: HomeContent = { ...h, thesis: { text: "Teams pay a *hidden* tax." } };
      const { unmount } = render(<Section def={def("thesis")} variant="thesis-band" content={{ home, global: g }} />);
      expect(textOf(section("thesis").querySelector(".L-big"))).toBe("Teams pay a hidden tax.");
      expect(textOf(section("thesis").querySelector("em.L-hl"))).toBe("hidden");
      expect(section("thesis")).toHaveTextContent("In partnership with Sapien Labs");
      unmount();
      render(<Section def={def("thesis")} variant="thesis-band" copy={{ noPartnerLine: true }} content={{ home, global: g }} />);
      expect(section("thesis")).not.toHaveTextContent("In partnership with Sapien Labs");
    });

    it("lets the admin's words win over a draft's override, and the override over the code's line", () => {
      const { unmount } = render(<Section def={def("thesis")} variant="thesis-band" copy={{ thesis: "The draft's line." }} />);
      expect(section("thesis")).toHaveTextContent("The draft's line.");
      unmount();
      render(<Section def={def("thesis")} variant="thesis-band" copy={{ thesis: "The draft's line." }} content={content} />);
      expect(section("thesis")).toHaveTextContent(plain(h.thesis.text));
      expect(section("thesis")).not.toHaveTextContent("The draft's line.");
    });

    it("sets the dictionary entry: the word, how it is said, where it is from, what it means", () => {
      render(<Section def={def("meaning")} variant={SITE.layout.sections.meaning} copy={SITE.copy} content={content} />);
      const el = section("meaning");
      expect(textOf(el.querySelector(".L-dict-word"))).toBe(h.dictionary.word);
      expect(textOf(el.querySelector(".L-dict-pron"))).toBe(h.dictionary.pronunciation);
      expect(textOf(el.querySelector(".L-dict-pos"))).toBe(h.dictionary.origin);
      expect(textOf(el.querySelector(".L-dict-def"))).toBe(plain(h.dictionary.definition));
      expect(within(el).getByRole("button", { name: /pronounced/ })).toBeInTheDocument();
    });

    it("leaves the meaning section empty when the entry sits beside the thesis", () => {
      render(<Section def={def("meaning")} variant="meaning-block" copy={{ thesisWithMeaning: true }} content={content} />);
      expect(section("meaning").querySelector(".L-dict")).toBeNull();
    });
  });

  describe("voices", () => {
    it("as cards, shows every testimonial with who said it", () => {
      render(<Section def={def("voices")} variant="voices-cards" content={content} />);
      const quotes = [...section("voices").querySelectorAll("figure")];
      expect(quotes).toHaveLength(g.testimonials.items.length);
      g.testimonials.items.forEach((t, i) => {
        expect(quotes[i].querySelector("blockquote")).toHaveTextContent(t.quote);
        expect(quotes[i].querySelector("figcaption")).toHaveTextContent(t.who);
      });
      expect(within(section("voices")).getByRole("heading", { level: 2 })).toHaveTextContent(h.voices.title);
    });
  });

  describe("case", () => {
    const site = { caseWithResearch: true };

    it("shows the case study's line and its numbers, and sends the download through the counted route", () => {
      render(<Section def={def("case")} variant={SITE.layout.sections.case} copy={site} content={content} />);
      const el = section("case");
      expect(el).toHaveTextContent(h.case.line);
      const stats = [...el.querySelectorAll(".L-stat")];
      expect(stats.map((s) => textOf(s.querySelector("dt")))).toEqual(h.case.stats.map((s) => s.n));
      expect(stats.map((s) => textOf(s.querySelector("dd")))).toEqual(h.case.stats.map((s) => s.label));
      expect(new Set(hrefsIn(el))).toEqual(new Set(["/download/case-study"]));
      expect(within(el).getByRole("link", { name: new RegExp(`^${h.case.cta}`) })).toHaveAttribute("target", "_blank");
      expect(isPublicFile(h.case.url)).toBe(true);
    });

    it("drops the download line when the case study has no file", () => {
      render(<Section def={def("case")} variant={SITE.layout.sections.case} copy={site} content={{ global: g, home: { ...h, case: { ...h.case, url: "" } } }} />);
      expect(section("case").querySelector(".L-report-links")).toBeNull();
    });

    // BUG: with no file set (Content, Home, Case study, the file field left
    // empty) the download line goes, but the cover beside it is still a
    // link to /download/case-study (src/app/layout/sections.tsx:1239),
    // which then has nothing to send and redirects to the home in a new
    // tab (src/app/download/[slug]/route.ts:24). Kept failing-on-purpose.
    it.fails("links nothing to the download when the case study has no file", () => {
      render(<Section def={def("case")} variant={SITE.layout.sections.case} copy={site} content={{ global: g, home: { ...h, case: { ...h.case, url: "" } } }} />);
      expect(hrefsIn(section("case"))).toEqual([]);
    });
  });

  describe("tool", () => {
    it("on the site: the admin's head and button, the button to the anchor the site names", () => {
      render(<Section def={def("tool")} variant={SITE.layout.sections.tool} copy={SITE.copy} content={content} />);
      const el = section("tool");
      expect(within(el).getByRole("heading", { level: 2 })).toHaveTextContent(h.tool.title);
      expect(within(el).getByRole("link", { name: new RegExp(h.tool.cta) })).toHaveAttribute("href", SITE.copy!.tool!.ctaHref);
      expect(el.querySelector(".teaser-pitch p")).toBeNull();
    });

    it("without the site's override: the button goes to the way in, and the pitch names the demonstration team's size", () => {
      render(<Section def={def("tool")} variant={def("tool").variants[0].id} />);
      const el = section("tool");
      expect(hrefsIn(el)).toEqual([ROUTES.start]);
      expect(el.querySelector(".teaser-pitch p")).toHaveTextContent(`a demonstration team of ${TEAM_SIZE}`);
      expect(el.textContent).not.toMatch(/your TeamQ score/i);
    });
  });

  describe("faq", () => {
    it("shows every question with its answer in the page, the first open, one open at a time", () => {
      render(<Section def={def("faq")} variant={SITE.layout.sections.faq} copy={SITE.copy} content={content} />);
      const items = [...section("faq").querySelectorAll("details")];
      expect(items).toHaveLength(h.faq.items.length);
      h.faq.items.forEach((item, i) => {
        expect(textOf(items[i].querySelector("summary span"))).toBe(plain(item.q));
        expect(textOf(items[i].querySelector(".L-faq-a"))).toBe(plain(item.a));
        expect(items[i].getAttribute("name")).toBe("faq");
      });
      expect(items.map((d) => d.open)).toEqual(h.faq.items.map((_, i) => i === 0));
    });

    it("exports the same questions as pairs", () => {
      expect(FAQ).toEqual(h.faq.items.map((i) => [i.q, i.a]));
    });
  });

  describe("offer and start", () => {
    it("links each offer to its section of Solutions", () => {
      render(<Section def={def("offer")} variant={def("offer").variants[0].id} content={content} />);
      expect(hrefsIn(section("offer"))).toEqual(h.offer.items.map((it) => `${ROUTES.solutions}#${it.hash}`));
      h.offer.items.forEach((it) => expect(section("offer")).toHaveTextContent(it.name));
    });

    it("closes with the question and the two ways on", () => {
      render(<Section def={def("start")} variant={def("start").variants[0].id} content={content} />);
      const el = section("start");
      expect(within(el).getByRole("heading", { level: 2 })).toHaveTextContent(h.start.title);
      expect(hrefsIn(el)).toEqual([ROUTES.start, ROUTES.contact]);
    });
  });

  it("marks for the scroll reveal only the sections the site names", () => {
    const reveal = SITE.copy!.revealSections!;
    for (const id of SITE.order!) {
      const { unmount } = render(<Section def={def(id)} variant={SITE.layout.sections[id]} copy={SITE.copy} content={content} />);
      expect(section(id).hasAttribute("data-reveal"), id).toBe(reveal.includes(id));
      unmount();
    }
  });
});

describe("the scroll reveal", () => {
  it("shows its content in place, at once, for a visitor who asked for less motion", () => {
    media.matches.add(REDUCED);
    const { container } = render(<Reveal><p>words</p></Reveal>);
    const el = container.querySelector<HTMLElement>(".L-reveal")!;
    expect(el.style.getPropertyValue("--r")).toBe("1");
    expect(el.dataset.in).toBe("true");
  });

  it("otherwise sets how far in it is from where it sits in the view, between 0 and 1", () => {
    const { container } = render(<Reveal className="extra"><p>words</p></Reveal>);
    const el = container.querySelector<HTMLElement>(".L-reveal.extra")!;
    const r = Number(el.style.getPropertyValue("--r"));
    expect(r).toBeGreaterThanOrEqual(0);
    expect(r).toBeLessThanOrEqual(1);
    expect(el.dataset.in).toBeUndefined();
  });
});

describe("Dictionary", () => {
  it("renders the defaults without being handed any words", () => {
    const { container } = render(<Dictionary />);
    expect(textOf(container.querySelector(".L-dict-word"))).toBe(h.dictionary.word);
  });
});

describe("testimonials", () => {
  it("QUOTES and quotesOf() are the admin's testimonials, in order", () => {
    const expected = g.testimonials.items.map((i) => ({ q: i.quote, who: i.who, role: i.role, photo: i.photo ?? "" }));
    expect(QUOTES).toEqual(expected);
    expect(quotesOf(g)).toEqual(expected);
  });

  it("every testimonial's photo is a file in public/", () => {
    expect(QUOTES.filter((q) => q.photo && !isPublicFile(q.photo)).map((q) => q.photo)).toEqual([]);
  });

  it("the carousel keeps every quote in the page and shows one, moved by its arrows", () => {
    const { container } = render(<Carousel />);
    const slides = () => [...container.querySelectorAll<HTMLElement>(".L-car2-slide")];
    const on = () => slides().findIndex((s) => s.dataset.on !== undefined);
    expect(slides()).toHaveLength(QUOTES.length);
    expect(on()).toBe(0);
    expect(slides().filter((s) => s.getAttribute("aria-hidden") !== "true")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Next testimonial" }));
    expect(on()).toBe(1);
    fireEvent.click(screen.getByRole("button", { name: "Previous testimonial" }));
    fireEvent.click(screen.getByRole("button", { name: "Previous testimonial" }));
    expect(on()).toBe(QUOTES.length - 1);
  });

  it("the carousel moves on by itself after a reading pause, until it is paused", () => {
    vi.useFakeTimers();
    const three = [{ q: "one two three", who: "A", role: "", photo: "" }, { q: "four", who: "B", role: "", photo: "" }, { q: "five", who: "C", role: "", photo: "" }];
    const { container } = render(<Carousel quotes={three} />);
    const on = () => [...container.querySelectorAll<HTMLElement>(".L-car2-slide")].findIndex((s) => s.dataset.on !== undefined);
    act(() => { vi.advanceTimersByTime(4999); });
    expect(on()).toBe(0);
    act(() => { vi.advanceTimersByTime(1); });
    expect(on()).toBe(1);
    fireEvent.click(screen.getByRole("button", { name: "Pause the testimonials" }));
    expect(screen.getByRole("button", { name: "Play the testimonials" })).toHaveAttribute("aria-pressed", "true");
    act(() => { vi.advanceTimersByTime(60_000); });
    expect(on()).toBe(1);
  });

  it("the carousel starts paused for a visitor who asked for less motion", () => {
    media.matches.add(REDUCED);
    render(<Carousel />);
    expect(screen.getByRole("button", { name: "Play the testimonials" })).toBeInTheDocument();
  });

  it("the carousel renders nothing with no quotes", () => {
    const { container } = render(<Carousel quotes={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("the metaphor cards", () => {
  it("every drawing in the code is a file in public/, the site's two cards included", () => {
    const all = [...ARCHETYPES, ...(SITE.copy?.cards ?? [])];
    expect(all.length).toBeGreaterThan(ARCHETYPES.length);
    expect(all.filter(([, , src]) => !isPublicFile(src)).map(([, , src]) => src)).toEqual([]);
  });

  it("the rotator shows one card with its name as the drawing's alt, and a click moves to the next", () => {
    media.matches.add(REDUCED);
    const { container } = render(<Rotator />);
    const n = String(ARCHETYPES.length).padStart(2, "0");
    expect(screen.getByRole("img")).toHaveAttribute("alt", ARCHETYPES[0][0]);
    expect(textOf(container.querySelector(".card-tag"))).toBe(`01 / ${n}`);
    fireEvent.click(container.querySelector("article")!);
    expect(screen.getByRole("heading", { level: 3 })).toHaveTextContent(ARCHETYPES[1][0]);
    expect(textOf(container.querySelector(".card-tag"))).toBe(`02 / ${n}`);
  });

  it("the gallery opens a card as a dialog and closes it on Escape", () => {
    render(<MetaphorGallery cards={SITE.copy!.cards} />);
    const [first] = SITE.copy!.cards!;
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: `Open ${first[0]}` }));
    expect(screen.getByRole("dialog", { name: first[0] })).toHaveAttribute("aria-modal", "true");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("the deck starts as a pile with one button, in the admin's word, and asks nothing of the network", () => {
    render(<CardDeck cards={SITE.copy!.cards} />);
    expect(screen.getByRole("button", { name: new RegExp(g.deck.shuffle) })).toBeInTheDocument();
    expect(document.querySelector(".L-deck")).toHaveAttribute("data-phase", "deck");
    expect(screen.queryByRole("img", { name: SITE.copy!.cards![0][0] })).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("the deck turns a card over: shuffle, pick, then the question beside the drawing", async () => {
    media.matches.add(REDUCED);
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ responses: ["What another team said."] }), { status: 200 })));
    const cards = SITE.copy!.cards!;
    render(<CardDeck cards={cards} />);
    fireEvent.click(screen.getByRole("button", { name: new RegExp(g.deck.shuffle) }));
    fireEvent.click(screen.getByRole("button", { name: new RegExp(g.deck.pick) }));
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    expect(document.querySelector(".L-deck")).toHaveAttribute("data-phase", "drawn");
    expect(screen.getByRole("heading", { level: 3 })).toHaveTextContent(g.deck.question);
    const drawn = screen.getAllByRole("img").map((i) => i.getAttribute("alt")).filter(Boolean);
    expect(drawn).toHaveLength(1);
    expect(cards.map(([name]) => name)).toContain(drawn[0]);
    expect(String(vi.mocked(fetch).mock.calls[0][0])).toBe(`/api/reflection?card=${encodeURIComponent(drawn[0]!)}`);
    expect(document.querySelector(".L-one-back")).toHaveTextContent("What another team said.");
    expect(screen.getByRole("button", { name: new RegExp(g.deck.share) })).toBeDisabled();
  });

  it("the deck renders nothing with no cards", () => {
    const { container } = render(<CardDeck cards={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("HeroVideo", () => {
  it("as a background is a silent loop hidden from assistive tech, the still first", () => {
    const { container } = render(<HeroVideo src="/film.mp4" background />);
    const wrap = container.querySelector(".L-video")!;
    expect(wrap).toHaveAttribute("aria-hidden", "true");
    const video = container.querySelector("video")!;
    expect(video).toHaveAttribute("poster", "/hero-poster.jpg");
    expect(isPublicFile("/hero-poster.jpg")).toBe(true);
    expect(video.loop).toBe(true);
    expect(video.muted).toBe(true);
  });

  it("otherwise plays the full film on a click, and goes back to the loop on the next", () => {
    render(<HeroVideo src="/film.mp4" />);
    const button = screen.getByRole("button", { name: "Play the full video" });
    fireEvent.click(button);
    expect(screen.getByRole("button", { name: "Back to the loop" }).querySelector("video")!.controls).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Back to the loop" }));
    expect(screen.getByRole("button", { name: "Play the full video" }).querySelector("video")!.controls).toBe(false);
  });
});
