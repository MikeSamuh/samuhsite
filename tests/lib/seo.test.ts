import { describe, expect, it } from "vitest";
import { DEFAULTS, type GlobalContent } from "@/lib/content/defaults";
import { GOOGLE_BUSINESS_URL } from "@/lib/contact-details";
import type { Post } from "@/lib/insights-shared";
import {
  DEFAULT_OG,
  LINKEDIN_URL,
  SITE_NAME,
  SITE_URL,
  TAGLINE,
  breadcrumbLd,
  faqLd,
  jobLd,
  organizationLd,
  pageMeta,
  postLd,
  websiteLd,
} from "@/lib/seo";

const ORG_ID = `${SITE_URL}/#organization`;

describe("the constants", () => {
  it("name the site at an https origin with no trailing slash", () => {
    expect(SITE_URL).toMatch(/^https:\/\/[a-z0-9.-]+$/);
    expect(new URL(SITE_URL).origin).toBe(SITE_URL);
    expect(DEFAULT_OG).toMatch(/^\//);
    expect(new URL(LINKEDIN_URL).protocol).toBe("https:");
  });
});

describe("pageMeta", () => {
  const input = { title: "About", description: "Who we are.", path: "/about" };

  it("gives the canonical URL, the Open Graph card and the Twitter card the same title, description and path", () => {
    const meta = pageMeta(input);
    expect(meta.title).toBe("About");
    expect(meta.description).toBe("Who we are.");
    expect(meta.alternates).toEqual({ canonical: "/about" });
    expect(meta.openGraph).toMatchObject({ title: "About", description: "Who we are.", url: "/about", siteName: SITE_NAME, locale: "en_US", type: "website" });
    expect(meta.twitter).toEqual({ card: "summary_large_image", title: "About", description: "Who we are.", images: [DEFAULT_OG] });
  });

  it("uses the drawn card, with its size and the tagline as alt, when the page has no image", () => {
    expect(pageMeta(input).openGraph?.images).toEqual([{ url: DEFAULT_OG, width: 1200, height: 630, alt: `${SITE_NAME}. ${TAGLINE}` }]);
  });

  it("uses the page's own image, with no size and the title as alt, on both cards", () => {
    const meta = pageMeta({ ...input, image: "/insights/episode-01.jpg" });
    expect(meta.openGraph?.images).toEqual([{ url: "/insights/episode-01.jpg", alt: "About" }]);
    expect(meta.twitter?.images).toEqual(["/insights/episode-01.jpg"]);
  });

  it("puts the title outside the template when it is absolute", () => {
    expect(pageMeta({ ...input, absolute: true }).title).toEqual({ absolute: "About" });
    expect(pageMeta({ ...input, absolute: true }).openGraph?.title).toBe("About");
  });

  it("marks an article with its date and authors", () => {
    const meta = pageMeta({ ...input, article: { publishedTime: "2025-05-26", authors: ["Rahul Varma"] } });
    expect(meta.openGraph).toMatchObject({ type: "article", publishedTime: "2025-05-26", authors: ["Rahul Varma"] });
  });
});

describe("organizationLd", () => {
  const global = (over: { footer?: Partial<GlobalContent["footer"]>; contact?: Partial<GlobalContent["contact"]> } = {}): GlobalContent => ({
    ...DEFAULTS.global,
    footer: { ...DEFAULTS.global.footer, ...over.footer },
    contact: { ...DEFAULTS.global.contact, ...over.contact },
  });

  it("is the organization the other data points at", () => {
    const ld = organizationLd(global());
    expect(ld).toMatchObject({ "@context": "https://schema.org", "@type": "Organization", "@id": ORG_ID, name: SITE_NAME, url: SITE_URL, slogan: TAGLINE, logo: `${SITE_URL}/samuh-logo.png` });
  });

  it("describes itself in the footer's words when there are some, and in its own when not", () => {
    expect(organizationLd(global({ footer: { about: "We work with teams." } })).description).toBe("We work with teams.");
    const fallback = organizationLd(global({ footer: { about: "" } })).description;
    expect(fallback).not.toBe("");
    expect(fallback).not.toContain(String.fromCharCode(0x2014));
  });

  it("gives the phone as digits with its plus, and never the email: structured data is plain text for a harvester", () => {
    const ld = organizationLd(global({ contact: { email: "team@example.com", phone: "+1 (555) 010-9999" } }));
    expect(ld).toMatchObject({ telephone: "+15550109999" });
    expect(ld).not.toHaveProperty("email");
    expect(JSON.stringify(ld)).not.toContain("team@example.com");
  });

  it("leaves out the email and the phone when there is none", () => {
    const ld = organizationLd(global({ contact: { email: "", phone: "" } }));
    expect(ld).not.toHaveProperty("email");
    expect(ld).not.toHaveProperty("telephone");
  });

  it("lists LinkedIn, the YouTube channel and the Google profile as the same organization", () => {
    expect(organizationLd(global({ footer: { youtubeUrl: "https://www.youtube.com/@example" } })).sameAs).toEqual([LINKEDIN_URL, "https://www.youtube.com/@example", GOOGLE_BUSINESS_URL].filter(Boolean));
    expect(organizationLd(global({ footer: { youtubeUrl: "" } })).sameAs).toEqual([LINKEDIN_URL, GOOGLE_BUSINESS_URL].filter(Boolean));
  });
});

describe("websiteLd", () => {
  it("is the site, published by the organization", () => {
    expect(websiteLd()).toEqual({
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: SITE_NAME,
      url: SITE_URL,
      publisher: { "@id": ORG_ID },
    });
  });
});

describe("faqLd", () => {
  it("is one Question per item, the admin's markers taken off", () => {
    expect(faqLd([{ q: "What is *TeamQ*?", a: "A ~measure~ of the *team*." }, { q: "Plain?", a: "Plain." }])).toEqual({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: [
        { "@type": "Question", name: "What is TeamQ?", acceptedAnswer: { "@type": "Answer", text: "A measure of the team." } },
        { "@type": "Question", name: "Plain?", acceptedAnswer: { "@type": "Answer", text: "Plain." } },
      ],
    });
  });

  it("is an empty page for no items", () => {
    expect(faqLd([]).mainEntity).toEqual([]);
  });
});

describe("breadcrumbLd", () => {
  it("numbers the trail from 1 and makes each path a full URL", () => {
    const ld = breadcrumbLd([{ name: "Home", path: "/" }, { name: "Insights", path: "/insights" }, { name: "Elsewhere", path: "https://example.com/x" }]);
    expect(ld["@type"]).toBe("BreadcrumbList");
    expect(ld.itemListElement).toEqual([
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
      { "@type": "ListItem", position: 2, name: "Insights", item: `${SITE_URL}/insights` },
      { "@type": "ListItem", position: 3, name: "Elsewhere", item: "https://example.com/x" },
    ]);
  });
});

describe("jobLd", () => {
  const job = { slug: "analyst", title: "Analyst", summary: "One line.", html: "<p>The role.</p>", location: "New York", remote: false, type: "Full-time", posted: "2026-11-06", closes: "2026-12-31" };

  it("is a JobPosting at the role's URL, hired by the organization, not applied for on Google", () => {
    expect(jobLd(job)).toMatchObject({
      "@context": "https://schema.org",
      "@type": "JobPosting",
      title: "Analyst",
      description: "<p>The role.</p>",
      url: `${SITE_URL}/careers/analyst`,
      datePosted: "2026-11-06",
      validThrough: "2026-12-31",
      hiringOrganization: { "@type": "Organization", "@id": ORG_ID, name: SITE_NAME, sameAs: SITE_URL },
      directApply: false,
    });
  });

  it("says only what the posting says: no salary", () => {
    const keys = Object.keys(jobLd(job));
    expect(keys.filter((k) => /salary/i.test(k))).toEqual([]);
  });

  it("falls back to the summary when the posting has no body", () => {
    expect(jobLd({ ...job, html: "" }).description).toBe("One line.");
  });

  it("leaves the dates out when they are empty", () => {
    const ld = jobLd({ ...job, posted: "", closes: "" });
    expect(ld.datePosted).toBeUndefined();
    expect(ld.validThrough).toBeUndefined();
  });

  it.each([
    ["Full-time", "FULL_TIME"],
    ["Part-time", "PART_TIME"],
    ["Contract", "CONTRACTOR"],
    ["Internship", "INTERN"],
    ["Something else", undefined],
  ])("reads the type %s as %s", (type, expected) => {
    expect(jobLd({ ...job, type }).employmentType).toBe(expected);
  });

  it("gives an on-site role its place", () => {
    const ld = jobLd(job);
    expect(ld).toMatchObject({ jobLocation: { "@type": "Place", address: { "@type": "PostalAddress", addressLocality: "New York" } } });
    expect(ld).not.toHaveProperty("jobLocationType");
  });

  it("gives no place when none was given", () => {
    const ld = jobLd({ ...job, location: "" });
    expect(ld).not.toHaveProperty("jobLocation");
    expect(ld).not.toHaveProperty("jobLocationType");
  });

  it("marks a remote role as telecommute, within the place when one was given", () => {
    const within = jobLd({ ...job, remote: true, location: "United States" });
    expect(within).toMatchObject({ jobLocationType: "TELECOMMUTE", applicantLocationRequirements: { "@type": "Country", name: "United States" } });
    expect(within).not.toHaveProperty("jobLocation");
    const anywhere = jobLd({ ...job, remote: true, location: "" });
    expect(anywhere).toMatchObject({ jobLocationType: "TELECOMMUTE" });
    expect(anywhere).not.toHaveProperty("applicantLocationRequirements");
  });
});

describe("postLd", () => {
  const post = (over: Partial<Post> = {}): Post => ({
    slug: "a-post",
    title: "A post",
    type: "article",
    status: "published",
    date: "2025-05-26",
    author: "Rahul Varma",
    summary: "What it says.",
    tags: ["capacity", "rituals"],
    body: "",
    ...over,
  });
  const URL_ = `${SITE_URL}/insights/a-post`;

  it("is an Article with the post's own words, by its author, published by the organization", () => {
    expect(postLd(post({ cover: "/insights/own.jpg" }))).toEqual({
      "@context": "https://schema.org",
      "@type": "Article",
      name: "A post",
      headline: "A post",
      description: "What it says.",
      url: URL_,
      mainEntityOfPage: URL_,
      datePublished: "2025-05-26",
      author: { "@type": "Person", name: "Rahul Varma" },
      publisher: { "@id": ORG_ID },
      keywords: "capacity, rituals",
      image: `${SITE_URL}/insights/own.jpg`,
    });
  });

  it("shows the default card for an article with no cover, and keeps a full URL as it is", () => {
    expect(postLd(post())).toMatchObject({ image: `${SITE_URL}${DEFAULT_OG}` });
    expect(postLd(post({ cover: "https://cdn.example.com/c.jpg" }))).toMatchObject({ image: "https://cdn.example.com/c.jpg" });
  });

  it("is a VideoObject for an episode with a video id", () => {
    const ld = postLd(post({ type: "video", videoId: "sAv65oo9qpc", videoUrl: "https://www.youtube.com/watch?v=sAv65oo9qpc", duration: "3:15", cover: "/insights/episode-01.jpg" }));
    expect(ld).toMatchObject({
      "@type": "VideoObject",
      name: "A post",
      url: URL_,
      uploadDate: "2025-05-26",
      thumbnailUrl: `${SITE_URL}/insights/episode-01.jpg`,
      duration: "PT3M15S",
      embedUrl: "https://www.youtube-nocookie.com/embed/sAv65oo9qpc",
      contentUrl: "https://www.youtube.com/watch?v=sAv65oo9qpc",
    });
    expect(ld).not.toHaveProperty("headline");
  });

  it("is an Article for a video post with no video id", () => {
    expect(postLd(post({ type: "video" }))["@type"]).toBe("Article");
  });

  const video = (duration?: string) => postLd(post({ type: "video", videoId: "sAv65oo9qpc", duration })) as { duration?: string; thumbnailUrl?: string };

  it.each([
    ["3:15", "PT3M15S"],
    ["1:02:10", "PT1H2M10S"],
    ["0:45", "PT45S"],
    ["12:00", "PT12M"],
    ["2:00:00", "PT2H"],
  ])("writes the length %s as %s", (duration, iso) => {
    expect(video(duration).duration).toBe(iso);
  });

  it("gives no length when the post has none, or it is not numbers", () => {
    expect(video(undefined).duration).toBeUndefined();
    expect(video("").duration).toBeUndefined();
    expect(video("three minutes").duration).toBeUndefined();
    expect(video("3:xx").duration).toBeUndefined();
  });

  it("gives no thumbnail for a video with no cover", () => {
    expect(video("3:15").thumbnailUrl).toBeUndefined();
  });

  // Current behaviour, and a suspected bug (src/lib/seo.ts, isoDuration): a
  // length of zero gives "PT", which is not an ISO 8601 duration. The
  // `|| undefined` at the end of the function can never apply, because the
  // string always starts with "PT".
  it("writes a length of zero as a bare PT", () => {
    expect(video("0:00").duration).toBe("PT");
  });
});
