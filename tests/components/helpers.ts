import { vi } from "vitest";

/** Helpers for the component tests. Not a test file. */

export type FetchArgs = [input: RequestInfo | URL, init?: RequestInit];

/** A JSON answer, as a route would give it. */
export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

/** Puts a fetch in place for one test and returns it, to assert on. */
export function stubFetch(answer: (...args: FetchArgs) => Response | Promise<Response>) {
  const mock = vi.fn(async (...args: FetchArgs) => answer(...args));
  vi.stubGlobal("fetch", mock);
  return mock;
}

/** The URL, the method and the parsed JSON body of one call to a fetch stub. */
export function call(mock: { mock: { calls: FetchArgs[] } }, n = 0): { url: string; method: string | undefined; body: unknown; init: RequestInit } {
  const [input, init = {}] = mock.mock.calls[n];
  const body = typeof init.body === "string" ? (JSON.parse(init.body) as unknown) : init.body;
  return { url: String(input), method: init.method, body, init };
}

/** A promise a test settles by hand, to hold a request open. */
export function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

export function rect(top: number, height: number, left = 0, width = 0): DOMRect {
  return { top, left, width, height, x: left, y: top, bottom: top + height, right: left + width, toJSON: () => ({}) } as DOMRect;
}

/** jsdom lays nothing out, so every box is zero. This gives the elements
 *  that match `selector` a box a test can move, and leaves the rest at
 *  zero. Change `box.top` and dispatch a scroll to move the page. */
export function layout(selector: string, start: { top: number; height: number; width?: number }) {
  const box = { top: start.top, height: start.height, width: start.width ?? 0 };
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    return this.matches(selector) ? rect(box.top, box.height, 0, box.width) : rect(0, 0);
  });
  return box;
}

/** The site's GA4 function, so a test can see what was tracked. */
export function stubGtag() {
  const gtag = vi.fn();
  vi.stubGlobal("gtag", gtag);
  return gtag;
}

/** A Storage in memory. Node 26 has a `localStorage` of its own that is
 *  undefined without a file to keep it in, and it hides jsdom's, so
 *  `window.localStorage` is undefined in a test run (reported). A test
 *  that needs it stubs the global with this. */
export function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() { return data.size; },
    clear: () => data.clear(),
    getItem: (key: string) => data.get(key) ?? null,
    key: (n: number) => [...data.keys()][n] ?? null,
    removeItem: (key: string) => { data.delete(key); },
    setItem: (key: string, value: string) => { data.set(key, String(value)); },
  };
}
