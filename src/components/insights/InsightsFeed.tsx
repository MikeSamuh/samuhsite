"use client";

import { useEffect, useState } from "react";
import { TOPICS, type PostType, type Topic } from "@/lib/insights-shared";
import type { InsightsContent } from "@/lib/content/defaults";
import { InsightCard, type CardData } from "./InsightCard";

const KINDS: { id: PostType | "all"; word: "all" | "video" | "articles" }[] = [
  { id: "all", word: "all" },
  { id: "video", word: "video" },
  { id: "article", word: "articles" },
];

/** The feed with its two filters: kind, and topic hub. Both are buttons,
 *  not links, so the page stays one URL and the back button stays sane. */
export function InsightsFeed({ posts, feed, post, head }: { posts: CardData[]; /** the filter words and the card words, from the admin */ feed: InsightsContent["feed"]; post: InsightsContent["post"]; /** the section's eyebrow and title: the filters sit under them, in the left column at desktop width (Wilfred, 7 Dec 2026) */ head: React.ReactNode }) {
  const [kind, setKind] = useState<PostType | "all">("all");
  // the nav's Insights list lands here: #articles and #videos open the feed
  // on that kind (the client, 4 Dec 2026)
  useEffect(() => {
    const read = () => {
      const h = window.location.hash;
      if (h === "#articles") setKind("article");
      else if (h === "#videos") setKind("video");
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  const [topic, setTopic] = useState<Topic | null>(null);
  const shown = posts.filter((p) => (kind === "all" || p.type === kind) && (!topic || p.tags.includes(topic)));
  return (
    <>
      <div className="L-head">
        <div>
          {head}
      <div className="ins-filters" role="group" aria-label="Filter the feed">
        <div className="ins-filter-row">
          {KINDS.map((k) => (
            <button key={k.id} type="button" className="ins-chip" aria-pressed={kind === k.id} onClick={() => setKind(k.id)}>{feed[k.word]}</button>
          ))}
        </div>
        <div className="ins-filter-row">
          <span className="L-cap ins-filter-h">{feed.topic}</span>
          {TOPICS.map((t) => (
            <button key={t} type="button" className="ins-chip ins-chip-topic" aria-pressed={topic === t} onClick={() => setTopic(topic === t ? null : t)}>{t}</button>
          ))}
        </div>
      </div>
        </div>
      </div>
      <div className="ins-feed-body">
        <p className="L-cap ins-count" aria-live="polite">{shown.length} of {posts.length}</p>
        <div className="ins-feed">
          {shown.map((p, i) => <InsightCard key={p.slug} post={p} priority={i < 3} words={post} />)}
        </div>
        {shown.length === 0 ? <p className="L-mid">{feed.empty}</p> : null}
      </div>
    </>
  );
}
