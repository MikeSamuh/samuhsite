"use client";

import { useEffect, useRef, useState } from "react";
import { Field } from "@/components/lead/Field";
import { Honeypot } from "@/components/lead/Honeypot";
import { Turnstile } from "@/components/lead/Turnstile";
import { useLeadSubmit } from "@/components/lead/useLeadSubmit";
import { EMAIL_SHAPE } from "@/lib/lead";
import type { CareersContent } from "@/lib/content/defaults";
import { useFormWords } from "@/components/site/GlobalWords";

/** The note on /careers when no role is open (Jake, call of 6 Nov 2026):
 *  a name, an email and a few lines, posted as flow "careers". It reaches
 *  the team by email and stays out of the CRM: these are not sales leads.
 *  Nothing is uploaded. */
export function CareersNote({ words }: { /** the note's words, from the admin's Careers page */ words: CareersContent["note"] }) {
  const { submit, state, attempt } = useLeadSubmit("careers");
  const f = useFormWords();
  const [errors, setErrors] = useState<{ name?: string; email?: string; message?: string }>({});
  const [token, setToken] = useState<string>();
  const done = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state === "done") done.current?.focus();
  }, [state]);

  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();
    const message = String(data.get("message") ?? "").trim();
    const found = {
      name: name ? undefined : f.nameRequired,
      email: !email ? f.emailRequired : !EMAIL_SHAPE.test(email) ? f.emailShape : undefined,
      message: message ? undefined : f.messageRequired,
    };
    setErrors(found);
    if (found.name || found.email || found.message) return;
    void submit({ name, email, message, company_website: String(data.get("company_website") ?? "") || undefined, turnstileToken: token });
  };

  if (state === "done") {
    return (
      <div className="L-talk-thanks" ref={done} tabIndex={-1} role="status">
        <p className="L-big">{words.thanks}</p>
      </div>
    );
  }

  return (
    <form className="careers-note" onSubmit={onSubmit} noValidate>
      <Field label={words.nameLabel} name="name" required autoComplete="name" error={errors.name} />
      <Field label={words.emailLabel} name="email" type="email" required autoComplete="email" error={errors.email} />
      <Field as="textarea" label={words.messageLabel} name="message" required rows={4} error={errors.message} />
      {state === "error" ? <p className="lead-error" role="alert">{f.failed}.</p> : null}
      <Honeypot />
      <Turnstile onToken={setToken} resetKey={attempt} />
      <div className="cta-row">
        <button className="btn" type="submit" disabled={state === "pending"}>{state === "pending" ? f.sending : words.button} <span className="arrow">&rarr;</span></button>
      </div>
    </form>
  );
}
