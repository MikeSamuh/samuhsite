import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // covers for YouTube embeds placed in the admin's editor, and images
    // uploaded there to Vercel Blob
    remotePatterns: [
      { protocol: "https", hostname: "i.ytimg.com" },
      { protocol: "https", hostname: "*.public.blob.vercel-storage.com" },
    ],
  },
  // the admin and its API are never indexed: the header backs up the
  // noindex tag on the pages, and covers the API, which has no tags
  async headers() {
    const noindex = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];
    return [
      { source: "/hq-7h3k/:path*", headers: noindex },
      { source: "/hq-7h3k", headers: noindex },
      { source: "/api/:path*", headers: noindex },
      { source: "/download/:path*", headers: noindex },
    ];
  },
  async redirects() {
    return [
      // The working draft became the site on 21 October 2026. Every draft
      // and tool URL that went out in review lands on its page at the root
      { source: "/draft/working", destination: "/", permanent: true },
      { source: "/draft/working/about", destination: "/about", permanent: true },
      { source: "/draft/working/process", destination: "/science", permanent: true },
      // Process became Methodology on the call of 6 November 2026, and
      // Methodology became The Science at /science on 16 November 2026
      { source: "/process", destination: "/science", permanent: true },
      { source: "/methodology", destination: "/science", permanent: true },
      { source: "/draft/working/solutions", destination: "/solutions", permanent: true },
      { source: "/draft/working/insights", destination: "/insights", permanent: true },
      { source: "/draft/working/contact", destination: "/contact", permanent: true },
      { source: "/draft/working/get-started", destination: "/teamq", permanent: true },
      { source: "/draft/:path*", destination: "/", permanent: true },
      { source: "/draft-1/:path*", destination: "/", permanent: true },
      { source: "/design", destination: "/", permanent: true },
      { source: "/layout", destination: "/", permanent: true },
      // Get Started became Explore TeamQ on 5 October. The route is kept for
      // the intake assessment, a later sprint
      { source: "/get-started", destination: "/teamq", permanent: false },
      // 3 November: /start became the email box on the home, /talk folded
      // into /contact
      { source: "/start", destination: "/#assess", permanent: false },
      { source: "/talk", destination: "/contact", permanent: false },
      // WordPress pages on samuh.work, from its page sitemap
      { source: "/about-us", destination: "/about", permanent: true },
      { source: "/offerings", destination: "/solutions", permanent: true },
      { source: "/contact-us", destination: "/contact", permanent: true },
      // WordPress archives: categories and authors fold into the feed
      { source: "/category/:path*", destination: "/insights", permanent: true },
      { source: "/author/:path*", destination: "/insights", permanent: true },
      { source: "/feed", destination: "/insights", permanent: true },
      { source: "/wp-content/:path*", destination: "/", permanent: true },
      { source: "/tag/:path*", destination: "/insights", permanent: true },
      // Yoast's and WordPress's sitemaps, still listed in Search Console
      { source: "/sitemap_index.xml", destination: "/sitemap.xml", permanent: true },
      { source: "/wp-sitemap.xml", destination: "/sitemap.xml", permanent: true },
      { source: "/post-sitemap.xml", destination: "/sitemap.xml", permanent: true },
      { source: "/page-sitemap.xml", destination: "/sitemap.xml", permanent: true },
      { source: "/category-sitemap.xml", destination: "/sitemap.xml", permanent: true },
      { source: "/author-sitemap.xml", destination: "/sitemap.xml", permanent: true },
      // WordPress posts on samuh.work, mapped to the new Insights slugs on
      // 12 October. The 21 live posts all carry over. /insights/ itself keeps
      // its path
      { source: "/episode-1-introduction-to-human-expansion", destination: "/insights/introduction", permanent: true },
      { source: "/episode-10-smartphones-harm-kids-what-can-parents-do", destination: "/insights/smartphones-harm-kids", permanent: true },
      { source: "/episode-11-a-short-history-of-performance-management", destination: "/insights/a-short-history-of-performance-management", permanent: true },
      { source: "/episode-12-six-universal-truths-of-great-performance", destination: "/insights/six-universal-truths-of-great-performance", permanent: true },
      { source: "/episode-13-how-to-pay-people-without-performance-ratings", destination: "/insights/how-to-pay-people-without-performance-ratings", permanent: true },
      { source: "/episode-14-principles-for-sustained-high-performance", destination: "/insights/four-principles-for-sustainable-high-performance", permanent: true },
      { source: "/episode-15-why-i-show-up-on-your-feed", destination: "/insights/why-i-show-up-on-your-feed", permanent: true },
      { source: "/episode-16-the-foundation-for-unstoppable-performance", destination: "/insights/the-foundation-for-unstoppable-performance", permanent: true },
      { source: "/episode-17-the-missing-link-for-healthy-habits", destination: "/insights/the-missing-link-for-healthy-habits", permanent: true },
      { source: "/episode-18-autonomy", destination: "/insights/autonomy", permanent: true },
      { source: "/episode-2-the-ugly-truth-about-smartphones", destination: "/insights/the-ugly-truth-about-smartphones", permanent: true },
      { source: "/episode-3-lets-redefine-success", destination: "/insights/lets-redefine-success", permanent: true },
      { source: "/episode-4-global-decline-in-wellbeing", destination: "/insights/global-decline-in-wellbeing", permanent: true },
      { source: "/episode-5-the-paradox-why-are-solutions-not-fixing-the-problem", destination: "/insights/the-paradox", permanent: true },
      { source: "/episode-6-insights-from-1-million-minds", destination: "/insights/insights-from-one-million-minds", permanent: true },
      { source: "/episode-7-wellbeing-more-than-happiness", destination: "/insights/wellbeing-more-than-happiness", permanent: true },
      { source: "/episode-8-lets-seek-inspiration-from-humanity-not-technology", destination: "/insights/seek-inspiration-from-humanity", permanent: true },
      { source: "/episode-9-the-social-self-and-why-it-matters", destination: "/insights/the-social-self", permanent: true },
      { source: "/have-you-heard-of-the-superchicken-experiment", destination: "/insights/the-superchicken-experiment", permanent: true },
      { source: "/team-performance-is-decided-in-the-moments-we-sometimes-miss", destination: "/insights/the-moments-we-sometimes-miss", permanent: true },
      { source: "/the-biggest-driver-for-performance-in-organizations", destination: "/insights/the-biggest-driver-of-performance", permanent: true },
    ];
  },
};

export default nextConfig;
