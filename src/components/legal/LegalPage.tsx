import { Markdown } from "@/components/insights/Markdown";
import type { LegalContent } from "@/lib/content/defaults";
import "@/components/insights/insights.css";

type Policy = LegalContent["privacy"] & { settings?: string };

/** Privacy, Terms and Cookies (3 Dec 2026): the policy's words from the
 *  admin's Legal page, in the Insights post's reading column. The cookie
 *  policy carries a button that opens the cookie settings (Consent.tsx
 *  opens on anything marked data-cookie-settings). */
export function LegalPage({ policy, labels }: { policy: Policy; labels: LegalContent["labels"] }) {
  return (
    <article>
      <section className="L-sec L-page-head ins-head ins-post-head">
        <div className="L-wrap">
          <div className="L-head">
            <div>
              <p className="eyebrow L-eyebrow">{labels.kicker}</p>
              <h1 className="display L-page-title">{policy.title}</h1>
              {policy.updated ? <p className="L-cap">{labels.updated} {policy.updated}</p> : null}
              {policy.settings ? (
                <div className="cta-row">
                  <button type="button" className="btn" data-cookie-settings>{policy.settings}</button>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </section>
      <section className="L-sec ins-body-sec">
        <div className="L-wrap L-wrap-narrow ins-body">
          <Markdown source={policy.body} />
        </div>
      </section>
    </article>
  );
}
