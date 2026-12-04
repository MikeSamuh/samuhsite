// The case study's download count (3 Dec 2026). A number and the time of
// the last one, nothing about who. Written by src/app/download/case-study,
// read by the admin's Analytics tab. Server only.

import { store } from "./store";

export const CASE_STUDY_STAT = "stats:case-study-downloads";

export interface DownloadStat { count: number; last: string }

export async function caseStudyDownloads(): Promise<DownloadStat | null> {
  try {
    return (await store().get<DownloadStat>(CASE_STUDY_STAT)) ?? { count: 0, last: "" };
  } catch {
    return null;
  }
}

export async function countCaseStudyDownload(): Promise<void> {
  const s = (await store().get<DownloadStat>(CASE_STUDY_STAT)) ?? { count: 0, last: "" };
  await store().set(CASE_STUDY_STAT, { count: s.count + 1, last: new Date().toISOString() });
}
