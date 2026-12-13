import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { GlobalWordsProvider, useFormWords, useGlobalWords } from "@/components/site/GlobalWords";
import { DEFAULTS, type GlobalContent } from "@/lib/content/defaults";

function Probe() {
  const g = useGlobalWords();
  const f = useFormWords();
  return (
    <>
      <p data-testid="accept">{g.consent.accept}</p>
      <p data-testid="send">{f.send}</p>
    </>
  );
}

const custom: GlobalContent = {
  ...DEFAULTS.global,
  consent: { ...DEFAULTS.global.consent, accept: "Yes to all" },
  forms: { ...DEFAULTS.global.forms, send: "Post it" },
};

describe("GlobalWords", () => {
  it("gives the defaults outside a provider", () => {
    render(<Probe />);
    expect(screen.getByTestId("accept")).toHaveTextContent(DEFAULTS.global.consent.accept);
    expect(screen.getByTestId("send")).toHaveTextContent(DEFAULTS.global.forms.send);
  });

  it("gives the admin's words inside a provider", () => {
    render(<GlobalWordsProvider value={custom}><Probe /></GlobalWordsProvider>);
    expect(screen.getByTestId("accept")).toHaveTextContent("Yes to all");
    expect(screen.getByTestId("send")).toHaveTextContent("Post it");
  });

  it("falls back to the defaults when the provider has no value", () => {
    render(<GlobalWordsProvider><Probe /></GlobalWordsProvider>);
    expect(screen.getByTestId("accept")).toHaveTextContent(DEFAULTS.global.consent.accept);
  });

  it("useFormWords is the forms part of useGlobalWords", () => {
    let g: GlobalContent | undefined;
    let f: GlobalContent["forms"] | undefined;
    function Read() {
      g = useGlobalWords();
      f = useFormWords();
      return null;
    }
    render(<GlobalWordsProvider value={custom}><Read /></GlobalWordsProvider>);
    expect(f).toBe(g?.forms);
  });
});
