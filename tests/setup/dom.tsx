/* eslint-disable @typescript-eslint/no-unused-vars -- the stand-ins take Next.js props off before the rest reaches the DOM */
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import type { AnchorHTMLAttributes, ImgHTMLAttributes, ReactNode } from "react";
import { afterEach, beforeEach, vi } from "vitest";

/** For the jsdom project: the matchers, a clean document after each test,
 *  and stand-ins for what jsdom and a test run do not have (the Next.js
 *  router, its link, image and script, and three browser APIs). */

afterEach(() => cleanup());

/** The router a test can read and assert on. `nav.pathname` and
 *  `nav.search` may be set before a render. */
export const nav = {
  pathname: "/",
  search: "",
  push: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
  back: vi.fn(),
  prefetch: vi.fn(),
};

vi.mock("next/navigation", () => ({
  useRouter: () => nav,
  usePathname: () => nav.pathname,
  useSearchParams: () => new URLSearchParams(nav.search),
  useParams: () => ({}),
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  redirect: (to: string) => {
    throw new Error(`NEXT_REDIRECT ${to}`);
  },
}));

vi.mock("next/link", () => ({
  default: ({ href, children, prefetch: _p, scroll: _s, replace: _r, ...rest }: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & { href: string | { pathname?: string }; children?: ReactNode; prefetch?: unknown; scroll?: unknown; replace?: unknown }) => (
    <a href={typeof href === "string" ? href : (href.pathname ?? "")} {...rest}>{children}</a>
  ),
}));

vi.mock("next/image", () => ({
  default: ({ src, alt, fill: _f, priority: _p, sizes: _s, quality: _q, placeholder: _ph, blurDataURL: _b, unoptimized: _u, ...rest }: Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & { src: string | { src: string }; fill?: unknown; priority?: unknown; quality?: unknown; placeholder?: unknown; blurDataURL?: unknown; unoptimized?: unknown }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={typeof src === "string" ? src : src.src} alt={alt ?? ""} {...rest} />
  ),
}));

vi.mock("next/script", () => ({ default: () => null }));

afterEach(() => {
  nav.pathname = "/";
  nav.search = "";
  for (const f of [nav.push, nav.replace, nav.refresh, nav.back, nav.prefetch]) f.mockClear();
});

/** `matchMedia` answers false to everything unless a test sets this, for
 *  example to "(prefers-reduced-motion: reduce)". */
export const media = { matches: new Set<string>() };

class Observer {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() { return []; }
}

function browser() {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: media.matches.has(query),
    media: query,
    onchange: null,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent: () => false,
  }));
  vi.stubGlobal("IntersectionObserver", Observer);
  vi.stubGlobal("ResizeObserver", Observer);
  window.scrollTo = (() => {}) as typeof window.scrollTo;
}

beforeEach(() => {
  media.matches.clear();
  browser();
});
