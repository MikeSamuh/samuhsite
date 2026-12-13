"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Honeypot } from "@/components/lead/Honeypot";
import { Turnstile } from "@/components/lead/Turnstile";
import { useLeadSubmit } from "@/components/lead/useLeadSubmit";
import { CONTACT_EMAIL } from "@/lib/contact-details";
import { Email } from "@/components/site/Email";
import type { ContactContent, GlobalContent } from "@/lib/content/defaults";
import { useFormWords } from "@/components/site/GlobalWords";

type FormWords = GlobalContent["forms"];
import { EMAIL_SHAPE } from "@/lib/lead";
import "./contact.css";

type Errors = Partial<Record<"name" | "interest" | "email" | "phone" | "consent", string>>;

/** enough digits to be a number someone can call back */
const PHONE_SHAPE = /^\+?[\d\s().-]{7,}$/;

function validate(f: FormWords, name: string, interest: string, email: string, phone: string, consent: boolean): Errors {
  const errors: Errors = {};
  if (!name) errors.name = f.nameRequired;
  if (!interest) errors.interest = f.interestRequired;
  if (!email) errors.email = f.emailRequired;
  else if (!EMAIL_SHAPE.test(email)) errors.email = f.emailShape;
  // the phone is optional (Wilfred, 11 Nov 2026): checked only when given
  if (phone && !PHONE_SHAPE.test(phone)) errors.phone = f.phoneShape;
  if (!consent) errors.consent = f.consentRequired;
  return errors;
}

/** One word of the sentence that is a dropdown (Wilfred, 6 Nov 2026): the
 *  chosen option shown in the display type with a caret, the real select
 *  laid over it, invisible, so the native menu and the keyboard still
 *  work. Until something is chosen the placeholder sits there, muted. */
function Pick({ name, label, choose, options, value, onChange, error, errorId, after }: { name: string; label: string; choose: string; options: { label: string }[]; value: string; onChange: (value: string) => void; error?: string; errorId: string; /** punctuation after the word, kept on its line */ after?: string }) {
  return (
    <span className={`contact-pick${value ? "" : " contact-pick-empty"}`}>
      <span className="contact-pick-text" aria-hidden="true">
        {value || choose}
        <svg className="contact-pick-caret" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
          <path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      {after ? <span className="contact-after" aria-hidden="true">{after}</span> : null}
      <select name={name} aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} required aria-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined}>
        <option value="">{choose}</option>
        {options.map(({ label: option }) => (
          <option key={option} value={option}>{option}</option>
        ))}
      </select>
    </span>
  );
}

/** A blank in the sentence: a text input in the display type, as wide as
 *  what is typed in it (a hidden copy of the text sets the width), the
 *  placeholder showing while it is empty. */
function Blank({ name, label, hint, error, errorId, after, optional, ...rest }: { name: string; label: string; hint: string; error?: string; errorId: string; /** punctuation after the blank, kept on its line */ after?: string; /** may be left empty */ optional?: boolean } & Pick<React.InputHTMLAttributes<HTMLInputElement>, "type" | "autoComplete" | "inputMode">) {
  const [value, setValue] = useState("");
  return (
    <span className="contact-blank">
      <span className="contact-blank-box">
        <span className="contact-blank-size" aria-hidden="true">{value || hint}</span>
        <input {...rest} name={name} aria-label={label} placeholder={hint} value={value} onChange={(event) => setValue(event.target.value)} required={!optional} aria-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined} />
      </span>
      {after ? <span className="contact-after" aria-hidden="true">{after}</span> : null}
    </span>
  );
}

/** The contact form (Wilfred, 5 Nov 2026). Posts flow "contact" to
 *  /api/lead and swaps to a thanks block in place. The words and the list
 *  are the admin's, under Contact.
 *
 *  6 Nov 2026: the form is two sentences in the display type, the
 *  dropdown and the blanks words of them. The message box and the button
 *  sit under, and the whole form holds one screen.
 *
 *  17 Nov 2026: "My name is [ ] and I'm interested in [what]. You can
 *  reach me at [email], or call me at [phone]." The dropdown opens on what
 *  the reader came from: a button on Solutions links here with
 *  ?interest=<key>. A box under the message lets SAMUH contact the
 *  person; the form does not send without it. */
export function ContactForm({ c }: { c: ContactContent["form"] }) {
  const { submit, state, attempt } = useLeadSubmit("contact");
  const f = useFormWords();
  const [errors, setErrors] = useState<Errors>({});
  const [token, setToken] = useState<string>();
  const [interest, setInterest] = useState("");
  // read once the page is in the browser, so the page itself stays static
  useEffect(() => {
    const key = new URLSearchParams(window.location.search).get("interest");
    const found = key ? c.interests.find((option) => option.key === key) : undefined;
    if (found) setInterest(found.label);
  }, [c.interests]);
  const form = useRef<HTMLFormElement>(null);
  const success = useRef<HTMLDivElement>(null);
  const id = useId();

  // the form is gone once it is sent, so focus moves to what replaced it
  useEffect(() => {
    if (state === "done") success.current?.focus();
  }, [state]);

  if (state === "done") {
    return (
      <div className="contact-done" ref={success} tabIndex={-1} role="status">
        <h2 className="contact-done-title">{c.doneTitle}</h2>
        <p>{c.doneText}</p>
      </div>
    );
  }

  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = (field: string) => String(data.get(field) ?? "").trim();
    const name = text("name");
    // the options carry their article for the sentence; the record does not
    const interest = text("interest").replace(/^an? /i, "");
    const email = text("email");
    const phone = text("phone");
    const consent = data.get("consent") === "on";

    const found = validate(f, name, interest, email, phone, consent);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }

    void submit({
      name,
      interest,
      consent,
      email,
      phone: phone || undefined,
      message: text("message") || undefined,
      company_website: text("company_website") || undefined,
      turnstileToken: token,
    });
  };

  const pending = state === "pending";
  const errorId = (field: keyof Errors) => `${id}-${field}`;

  return (
    <form className="lead-form contact-form" ref={form} onSubmit={onSubmit} noValidate>
      <div className="contact-sentences">
        <p className="contact-sentence">
          {/* four lines, each its words and its blank (Wilfred, 17 Nov 2026) */}
          <span className="contact-clause">
            {c.myName}{" "}
            <Blank name="name" label={c.name} hint={c.nameHint} type="text" autoComplete="name" error={errors.name} errorId={errorId("name")} />
          </span>
          <span className="contact-clause">
            {c.interestedIn}{" "}
            <Pick name="interest" label={c.interestedIn} choose={c.choose} options={c.interests} value={interest} onChange={setInterest} error={errors.interest} errorId={errorId("interest")} after="." />
          </span>
        </p>
        <p className="contact-sentence">
          <span className="contact-clause">
            {c.myEmail}{" "}
            <Blank name="email" label={c.email} hint={c.emailHint} type="email" autoComplete="email" inputMode="email" error={errors.email} errorId={errorId("email")} after="," />
          </span>
          <span className="contact-clause">
            {c.myPhone}{" "}
            <Blank name="phone" label={c.phone} hint={c.phoneHint} type="tel" autoComplete="tel" inputMode="tel" optional error={errors.phone} errorId={errorId("phone")} after="." />
            {" "}<span className="contact-optional">{f.optional}</span>
          </span>
        </p>
      </div>
      {(["name", "interest", "email", "phone"] as const).map((field) =>
        errors[field] ? <p className="lead-error contact-error" key={field} id={errorId(field)} role="alert">{errors[field]}</p> : null,
      )}
      {/* the message is a line in the accent, as the blanks are, that grows
          down as more is typed (Wilfred, 17 Nov 2026) */}
      <label className="contact-message">
        <span className="contact-message-label">{c.message} <span className="contact-optional">{f.optional}</span></span>
        <textarea name="message" rows={1} onInput={(event) => { const box = event.currentTarget; box.style.height = "auto"; box.style.height = `${box.scrollHeight}px`; }} />
      </label>
      <label className="contact-consent">
        <input type="checkbox" name="consent" required aria-invalid={errors.consent ? true : undefined} aria-describedby={errors.consent ? errorId("consent") : undefined} />
        <span>{c.consent}</span>
      </label>
      {errors.consent ? <p className="lead-error contact-error" id={errorId("consent")} role="alert">{errors.consent}</p> : null}
      <Honeypot />
      <Turnstile onToken={setToken} resetKey={attempt} />
      {state === "error" ? (
        <p className="lead-error contact-failed" role="alert">
          {f.failedMessage}
          {CONTACT_EMAIL ? <>, {f.orEmail} <Email className="inline-link" value={CONTACT_EMAIL} /></> : null}.
        </p>
      ) : null}
      <button className="btn" type="submit" disabled={pending}>
        {pending ? c.sending : c.button}
      </button>
    </form>
  );
}
