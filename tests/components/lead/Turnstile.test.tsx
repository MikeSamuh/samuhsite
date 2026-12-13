import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Turnstile } from "@/components/lead/Turnstile";

// The widget's script is loaded once for the page and remembered by the
// module, so these tests run in order: no key, a load that fails, then a
// load that succeeds and stays loaded.

const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const scripts = () => Array.from(document.head.querySelectorAll<HTMLScriptElement>(`script[src="${SRC}"]`));

type Options = Parameters<NonNullable<Window["turnstile"]>["render"]>[1];

function api() {
  const turnstile = {
    render: vi.fn<(el: HTMLElement, options: Options) => string>(() => "widget-1"),
    reset: vi.fn(),
    remove: vi.fn(),
  };
  window.turnstile = turnstile;
  return turnstile;
}

/** Lets the script's promise and what follows it run. */
const settle = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });

let loaded = false;
/** Says the script has arrived, the first time it is asked for. */
async function arrive() {
  if (!loaded) {
    const script = scripts().at(-1);
    await act(async () => { script?.onload?.call(script, new Event("load")); });
    loaded = true;
  }
  await settle();
}

beforeEach(() => {
  delete window.turnstile;
});

afterEach(() => {
  delete window.turnstile;
});

describe("Turnstile without a site key", () => {
  it("renders nothing and loads no script", async () => {
    delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    const onToken = vi.fn();
    const { container } = render(<Turnstile onToken={onToken} />);
    await settle();
    expect(container).toBeEmptyDOMElement();
    expect(scripts()).toHaveLength(0);
    expect(onToken).not.toHaveBeenCalled();
  });
});

describe("Turnstile with a site key", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = "test-site-key";
  });

  it("asks for Cloudflare's script, and gives no token when it fails to load", async () => {
    const turnstile = api();
    const onToken = vi.fn();
    const { container } = render(<Turnstile onToken={onToken} />);
    expect(container.querySelector("div")).toBeInTheDocument();
    expect(scripts()).toHaveLength(1);
    expect(scripts()[0].async).toBe(true);

    const script = scripts()[0];
    await act(async () => { script.onerror?.call(script, new Event("error")); });
    await settle();
    expect(turnstile.render).not.toHaveBeenCalled();
    expect(onToken).not.toHaveBeenCalled();
  });

  it("asks for the script again after a failure, then renders an invisible widget with the key", async () => {
    const turnstile = api();
    const { container } = render(<Turnstile onToken={vi.fn()} />);
    expect(scripts()).toHaveLength(2);
    await arrive();
    expect(turnstile.render).toHaveBeenCalledTimes(1);
    const [el, options] = turnstile.render.mock.calls[0];
    expect(el).toBe(container.querySelector("div"));
    expect(options.sitekey).toBe("test-site-key");
    expect(options.size).toBe("invisible");
  });

  it("does not load the script twice", async () => {
    api();
    const before = scripts().length;
    render(<Turnstile onToken={vi.fn()} />);
    render(<Turnstile onToken={vi.fn()} />);
    await arrive();
    expect(scripts()).toHaveLength(before);
  });

  it("hands the token up, and undefined when it expires or errors", async () => {
    const turnstile = api();
    const onToken = vi.fn();
    render(<Turnstile onToken={onToken} />);
    await arrive();
    const options = turnstile.render.mock.calls[0][1];
    options.callback("token-abc");
    expect(onToken).toHaveBeenLastCalledWith("token-abc");
    options["expired-callback"]();
    expect(onToken).toHaveBeenLastCalledWith(undefined);
    options.callback("token-def");
    options["error-callback"]();
    expect(onToken).toHaveBeenLastCalledWith(undefined);
    expect(onToken).toHaveBeenCalledTimes(4);
  });

  it("calls the latest onToken, not the one it was rendered with first", async () => {
    const turnstile = api();
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = render(<Turnstile onToken={first} />);
    await arrive();
    rerender(<Turnstile onToken={second} />);
    turnstile.render.mock.calls[0][1].callback("token-abc");
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledWith("token-abc");
    expect(turnstile.render).toHaveBeenCalledTimes(1);
  });

  it("throws the spent token away and resets the widget when resetKey changes", async () => {
    const turnstile = api();
    const onToken = vi.fn();
    const { rerender } = render(<Turnstile onToken={onToken} resetKey={0} />);
    await arrive();
    expect(turnstile.reset).not.toHaveBeenCalled();
    rerender(<Turnstile onToken={onToken} resetKey={1} />);
    expect(onToken).toHaveBeenLastCalledWith(undefined);
    expect(turnstile.reset).toHaveBeenCalledWith("widget-1");
    rerender(<Turnstile onToken={onToken} resetKey={2} />);
    expect(turnstile.reset).toHaveBeenCalledTimes(2);
  });

  it("removes the widget when it leaves the page", async () => {
    const turnstile = api();
    const { unmount } = render(<Turnstile onToken={vi.fn()} />);
    await arrive();
    unmount();
    expect(turnstile.remove).toHaveBeenCalledWith("widget-1");
  });

  it("renders no widget if it left the page before the script arrived", async () => {
    const turnstile = api();
    const { unmount } = render(<Turnstile onToken={vi.fn()} />);
    unmount();
    await arrive();
    expect(turnstile.render).not.toHaveBeenCalled();
    expect(turnstile.remove).not.toHaveBeenCalled();
  });
});
