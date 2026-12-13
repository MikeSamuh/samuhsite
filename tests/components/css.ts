import { vi } from "vitest";

/** The stylesheets the components import. Vite cannot process them in a
 *  test run: postcss.config.mjs names its plugin as a string, the way
 *  Next.js reads it, and Vite refuses that. Until vitest.config.ts turns
 *  CSS processing off (reported), a test file whose component imports a
 *  stylesheet imports this file first. Not a test file. */
vi.mock("@/components/lead/lead.css", () => ({}));
vi.mock("@/components/contact/contact.css", () => ({}));
vi.mock("@/components/start/start.css", () => ({}));
vi.mock("@/components/site/consent.css", () => ({}));
vi.mock("@/components/teamq-teaser/teaser.css", () => ({}));
vi.mock("@/components/insights/insights.css", () => ({}));
vi.mock("@/app/layout/design.css", () => ({}));
vi.mock("@/app/layout/backdrops.css", () => ({}));
vi.mock("@/app/layout/layout.css", () => ({}));
