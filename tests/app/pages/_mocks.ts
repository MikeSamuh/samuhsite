import { beforeEach, vi } from "vitest";

/** Import this file first in a test that renders a page or a section.
 *
 *  The site's stylesheets, as nothing. The repo's PostCSS config names its
 *  Tailwind plugin as a string, which Next resolves and Vite does not, so a
 *  stylesheet import fails under Vitest. A test needs no styles. */
vi.mock("@/app/globals.css", () => ({}));
vi.mock("@/app/hq-7h3k/admin.css", () => ({}));
vi.mock("@/app/layout/backdrops.css", () => ({}));
vi.mock("@/app/layout/design.css", () => ({}));
vi.mock("@/app/layout/layout.css", () => ({}));
vi.mock("@/components/contact/contact.css", () => ({}));
vi.mock("@/components/insights/insights.css", () => ({}));
vi.mock("@/components/lead/lead.css", () => ({}));
vi.mock("@/components/site/consent.css", () => ({}));
vi.mock("@/components/start/start.css", () => ({}));
vi.mock("@/components/teamq-teaser/teaser.css", () => ({}));

/** `unstable_cache` needs Next's server to run. Here it is the function
 *  itself, so every read goes to the store in memory and a test that seeds
 *  the store sees its own data. */
vi.mock("next/cache", () => ({
  unstable_cache: <T,>(fn: T): T => fn,
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

/** jsdom has no canvas and says so on stderr each time one is asked for.
 *  The home's confetti asks, and already does nothing without a context. */
beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});
