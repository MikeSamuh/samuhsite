import Script from "next/script";

// SAMUH's pixel. NEXT_PUBLIC_META_PIXEL_ID overrides it; the ID is public
// either way, it ships in the page source.
const PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || "2982347428771375";

/**
 * The Meta (Facebook) Pixel. Production only, so previews and local runs
 * stay out of the ad account's numbers. Loaded after the page is
 * interactive, like the GA4 tag. The pixel follows client-side route
 * changes by itself (it listens to the History API), so one PageView call
 * here covers every page. Cookie consent gates this with GA4 when M4 lands.
 */
export function MetaPixel() {
  if (process.env.VERCEL_ENV !== "production") return null;
  return (
    <>
      <Script id="meta-pixel" strategy="afterInteractive">
        {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${PIXEL_ID}');fbq('track','PageView');`}
      </Script>
      <noscript>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          height="1"
          width="1"
          style={{ display: "none" }}
          alt=""
          src={`https://www.facebook.com/tr?id=${PIXEL_ID}&ev=PageView&noscript=1`}
        />
      </noscript>
    </>
  );
}
