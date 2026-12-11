"use client";
import { useState } from "react";
import type { FormEvent } from "react";
import type { UiStrings } from "@/lib/ui-strings";

export default function ContactForm({ t }: { t: UiStrings }) {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    if (!String(data.get("message") ?? "").trim() || !String(data.get("email") ?? "").includes("@")) { setStatus(t.contactError); return; }
    setBusy(true); setStatus("");
    try {
      const r = await fetch("/api/_site/contact", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message: data.get("message"), email: data.get("email"), path: location.pathname }) });
      if (!r.ok) throw new Error(String(r.status));
      setStatus(t.contactSent); form.reset();
    } catch { setStatus(t.contactError); } finally { setBusy(false); }
  }
  return (
    <form data-shipsite-contact onSubmit={send} noValidate>
      <label htmlFor="contact-email">{t.contactEmailLabel}</label>
      <input id="contact-email" type="email" name="email" required autoComplete="email" />
      <label htmlFor="contact-message">{t.contactMessageLabel}</label>
      <textarea id="contact-message" name="message" rows={7} required />
      <button className="primary" type="submit" aria-busy={busy}>{busy ? t.contactSending : t.contactSend}</button>
      <p data-shipsite-status role="status" aria-live="polite">{status}</p>
    </form>
  );
}
