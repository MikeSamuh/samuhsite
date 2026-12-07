// Download counts for the case studies (3 Dec 2026; the second case study
// on 7 Dec). A number and the time of the last one per file, nothing about
// who. Written by src/app/download/[slug], read by the admin's Analytics
// tab. Server only.

import { store } from "./store";

export interface DownloadStat { count: number; last: string }

/** the home's case study keeps the key it has counted under since 3 Dec */
const keyFor = (slug: string) => (slug === "case-study" ? "stats:case-study-downloads" : `stats:downloads:${slug}`);

export async function downloadStat(slug: string): Promise<DownloadStat | null> {
  try {
    return (await store().get<DownloadStat>(keyFor(slug))) ?? { count: 0, last: "" };
  } catch {
    return null;
  }
}

export async function countDownload(slug: string): Promise<void> {
  const s = (await store().get<DownloadStat>(keyFor(slug))) ?? { count: 0, last: "" };
  await store().set(keyFor(slug), { count: s.count + 1, last: new Date().toISOString() });
}
