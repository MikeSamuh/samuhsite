import { render, screen } from "@testing-library/react";
import Link from "next/link";
import { expect, it } from "vitest";
import { store } from "@/lib/admin/store";

it("the dom project renders, with the link stand-in and the store in memory", async () => {
  render(<Link href="/about">About</Link>);
  expect(screen.getByRole("link", { name: "About" })).toHaveAttribute("href", "/about");
  await store().set("k", { a: 1 });
  expect(await store().get("k")).toEqual({ a: 1 });
  await expect(fetch("https://example.com")).rejects.toThrow(/reached the network/);
});
