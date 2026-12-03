"use client";

import { createContext, useContext } from "react";
import { DEFAULTS, type GlobalContent } from "@/lib/content/defaults";

/** The admin's site-wide words, for client components deep in a page (the
 *  forms) that the server page cannot hand them to directly. SiteShell
 *  provides it; outside the shell the defaults apply. */
const GlobalWords = createContext<GlobalContent>(DEFAULTS.global);

export function GlobalWordsProvider({ value, children }: { value?: GlobalContent; children: React.ReactNode }) {
  return <GlobalWords.Provider value={value ?? DEFAULTS.global}>{children}</GlobalWords.Provider>;
}

export const useGlobalWords = () => useContext(GlobalWords);
/** The form messages: errors, "Sending", "(optional)" and the rest. */
export const useFormWords = () => useContext(GlobalWords).forms;
