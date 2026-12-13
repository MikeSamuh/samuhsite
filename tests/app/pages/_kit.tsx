import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import type { ReactElement } from "react";
import { DEFAULTS } from "@/lib/content/defaults";
import { pageMeta } from "@/lib/seo";
import { CAREERS_PATH, ROUTES, TEAMQ_PATH } from "@/lib/site";
import { LANDING } from "@/lib/landing";

/** What the page tests share. Not a test file. Import "./_mocks" before
 *  this in a test, so the stylesheets and next/cache are stood in for. */

const ROOT = process.cwd();
export const PUBLIC_DIR = path.join(ROOT, "public");
const SITE_DIR = path.join(ROOT, "src", "app", "(site)");

/** The admin's *markers* and ~markers~ off a line, and its spaces evened. */
export const plain = (s: string) => s.replace(/[*~]/g, "").replace(/\s+/g, " ").trim();

export const textOf = (el: Element | null) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();

/** `params` and `searchParams` as Next 15 hands them to a page. */
export const props = <P extends Record<string, string>>(params: P, searchParams: Record<string, string> = {}) => ({
  params: Promise.resolve(params),
  searchParams: Promise.resolve(searchParams),
});

export interface StaticPage {
  /** the path the page file sits at */
  path: string;
  load: () => Promise<{ default: () => Promise<ReactElement>; generateMetadata?: () => Promise<Metadata>; metadata?: Metadata }>;
  /** the page's metadata, as pageMeta() makes it from the defaults */
  meta: Metadata;
  /** the main heading, from the defaults */
  h1: string;
}

const legal = DEFAULTS.legal;

/** Every public page with a fixed path, and what its defaults promise. */
export const STATIC_PAGES: StaticPage[] = [
  {
    path: ROUTES.home,
    load: () => import("@/app/(site)/page"),
    meta: pageMeta({ title: DEFAULTS.home.meta.title, absolute: true, description: DEFAULTS.home.meta.description, path: ROUTES.home }),
    h1: DEFAULTS.home.hero.title,
  },
  {
    path: ROUTES.about,
    load: () => import("@/app/(site)/about/page"),
    meta: pageMeta({ title: DEFAULTS.about.meta.title, description: DEFAULTS.about.meta.description, path: ROUTES.about }),
    h1: DEFAULTS.about.head.title,
  },
  {
    path: ROUTES.process,
    load: () => import("@/app/(site)/science/page"),
    meta: pageMeta({ title: DEFAULTS.process.meta.title, description: DEFAULTS.process.meta.description, path: ROUTES.process }),
    h1: DEFAULTS.process.head.title,
  },
  {
    path: ROUTES.solutions,
    load: () => import("@/app/(site)/solutions/page"),
    meta: pageMeta({ title: DEFAULTS.solutions.meta.title, description: DEFAULTS.solutions.meta.description, path: ROUTES.solutions }),
    h1: DEFAULTS.solutions.head.title,
  },
  {
    path: ROUTES.insights,
    load: () => import("@/app/(site)/insights/page"),
    meta: pageMeta({ title: DEFAULTS.insights.meta.title, description: DEFAULTS.insights.meta.description, path: ROUTES.insights }),
    h1: DEFAULTS.insights.head.title,
  },
  {
    path: ROUTES.contact,
    load: () => import("@/app/(site)/contact/page"),
    meta: pageMeta({ title: DEFAULTS.contact.meta.title, description: DEFAULTS.contact.meta.description, path: ROUTES.contact }),
    h1: DEFAULTS.contact.head.title,
  },
  {
    path: TEAMQ_PATH,
    load: () => import("@/app/(site)/teamq/page"),
    meta: pageMeta({ title: DEFAULTS.teamq.meta.title, description: DEFAULTS.teamq.meta.description, path: TEAMQ_PATH }),
    h1: DEFAULTS.teamq.head.title,
  },
  {
    path: CAREERS_PATH,
    load: () => import("@/app/(site)/careers/page"),
    meta: pageMeta({ title: DEFAULTS.careers.meta.title, description: DEFAULTS.careers.meta.description, path: CAREERS_PATH }),
    h1: DEFAULTS.careers.head.title,
  },
  {
    path: "/privacy",
    load: () => import("@/app/(site)/privacy/page"),
    meta: pageMeta({ title: legal.privacy.title, description: legal.privacy.description, path: "/privacy" }),
    h1: legal.privacy.title,
  },
  {
    path: "/terms",
    load: () => import("@/app/(site)/terms/page"),
    meta: pageMeta({ title: legal.terms.title, description: legal.terms.description, path: "/terms" }),
    h1: legal.terms.title,
  },
  {
    path: "/cookies",
    load: () => import("@/app/(site)/cookies/page"),
    meta: pageMeta({ title: legal.cookies.title, description: legal.cookies.description, path: "/cookies" }),
    h1: legal.cookies.title,
  },
];

/** The landing page: unlinked and out of the index, so it is not in
 *  STATIC_PAGES, but it is public and it renders in the same shell. */
export const LANDING_CARDS = LANDING.find((l) => l.id === "metaphor-cards")!;

/** A page's element inside the public shell, as the (site) layout wraps it. */
export async function inSite(page: ReactElement): Promise<ReactElement> {
  const { default: SiteLayout } = await import("@/app/(site)/layout");
  return SiteLayout({ children: page });
}

/** Every href in the tree, as written. */
export const hrefsIn = (root: ParentNode): string[] => [...root.querySelectorAll("a[href]")].map((a) => a.getAttribute("href") ?? "");

export const isInternal = (href: string) => href.startsWith("/") && !href.startsWith("//");

/** "/solutions?interest=x#sprints" as its three parts. */
export function parts(href: string): { pathname: string; query: URLSearchParams; hash: string } {
  const u = new URL(href, "https://test.invalid");
  return { pathname: u.pathname.replace(/(.)\/$/, "$1"), query: u.searchParams, hash: u.hash.slice(1) };
}

/** True when the path is a page file under src/app/(site) with a fixed path. */
export const isStaticRoute = (pathname: string) => fs.existsSync(path.join(SITE_DIR, ...pathname.split("/").filter(Boolean), "page.tsx"));

/** True when the path is a file in public/. */
export function isPublicFile(pathname: string): boolean {
  const file = path.join(PUBLIC_DIR, decodeURIComponent(pathname));
  return file.startsWith(PUBLIC_DIR + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile();
}
