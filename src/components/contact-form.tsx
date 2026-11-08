"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { contactForm, links } from "@/content/site";

type Status = "idle" | "sending" | "sent" | "error";
const { limits } = contactForm;

const inputClass =
  "mt-2.5 block w-full rounded-md border border-line bg-bg px-3.5 text-[15px] text-fg transition-colors duration-200 placeholder:text-subtle hover:border-line-strong focus-visible:border-line-strong focus-visible:outline-offset-0 autofill:shadow-[inset_0_0_0_1000px_var(--color-bg)] autofill:[-webkit-text-fill-color:var(--color-fg)]";

/** Sends the message to /api/contact, which emails it through Resend. Falls back to the visitor's email app if that isn't configured. */
export function ContactForm() {
  const [status, setStatus] = useState<Status>("idle");
  const [sender, setSender] = useState({ name: "", email: "" });
  const doneHeading = useRef<HTMLHeadingElement>(null);
  const firstInput = useRef<HTMLInputElement>(null);
  const returning = useRef(false);

  // Move focus to whatever replaced the element the user was on.
  useEffect(() => {
    if (status === "sent") doneHeading.current?.focus();
    if (status === "idle" && returning.current) {
      returning.current = false;
      firstInput.current?.focus();
    }
  }, [status]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const value = (key: string) => String(data.get(key) ?? "").trim();
    // `website` is the honeypot; the API route quietly drops submissions that fill it.
    const fields = {
      name: value("name"),
      email: value("email"),
      company: value("company"),
      topics: data.getAll("topic").map(String),
      message: value("message"),
      website: value("website"),
    };

    setStatus("sending");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(fields),
      });

      if (res.status === 503) {
        // Email sending isn't configured on this deployment: hand the message to the visitor's email app instead.
        const subject = `${fields.topics.join(", ") || "Project enquiry"} from ${fields.name}`;
        const signature = [fields.name, fields.company, fields.email].filter(Boolean).join("\n");
        location.href = `mailto:${links.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`${fields.message}\n\n${signature}`)}`;
        setStatus("idle");
        return;
      }
      if (!res.ok) throw new Error(`Contact API responded ${res.status}`);

      setSender({ name: fields.name.split(/\s+/)[0], email: fields.email });
      form.reset();
      setStatus("sent");
    } catch {
      setStatus("error");
    }
  }

  const sending = status === "sending";
  const sent = status === "sent";

  return (
    // The panel is the root now, not the form: the confirmation latches over the form
    // instead of replacing it, so the panel keeps its height and the footer stays put.
    <div className="panel relative overflow-hidden">
      {/* The whole state machine of one request, in one fixed place. The title stays
          static because it is the form's accessible name; the state goes in the
          right-hand span, which is already aria-hidden. */}
      <div className="relative flex h-11 items-center justify-between gap-4 border-b border-line px-5 font-mono text-xs md:px-8">
        <span id="contact-form-title" className="text-muted">
          New message
        </span>
        <span aria-hidden className="flex items-center gap-2 text-subtle">
          {sent && <span className="size-1.5 rounded-full bg-accent" />}
          {/* Failure is not a live state, so it does not get the accent. */}
          {status === "error" && <span className="size-1.5 rounded-full bg-fg" />}
          {sent ? "200 OK" : status === "error" ? "Failed" : "POST /contact"}
        </span>
        {sending && (
          // Lands exactly on the existing border-b, so no new chrome: a hairline goes live.
          <span aria-hidden className="absolute inset-x-0 -bottom-px h-px overflow-hidden">
            <span className="block h-full w-1/4 bg-accent motion-safe:animate-[request-sweep_1.15s_cubic-bezier(0.65,0,0.35,1)_infinite] motion-reduce:w-full motion-reduce:bg-accent/40" />
          </span>
        )}
      </div>

      <form onSubmit={onSubmit} aria-labelledby="contact-form-title" aria-busy={sending} inert={sent} className="relative">
        <div className="grid gap-6 p-5 sm:grid-cols-2 md:p-8">
          <div className="field">
            <label htmlFor="contact-name" className="eyebrow">
              Name
            </label>
            <input
              ref={firstInput}
              id="contact-name"
              name="name"
              required
              maxLength={limits.name}
              autoComplete="name"
              className={`${inputClass} h-11`}
            />
          </div>

          <div className="field">
            <label htmlFor="contact-email" className="eyebrow">
              Email
            </label>
            <input
              id="contact-email"
              name="email"
              type="email"
              required
              maxLength={limits.email}
              autoComplete="email"
              spellCheck={false}
              className={`${inputClass} h-11`}
            />
          </div>

          <div className="field sm:col-span-2">
            <label htmlFor="contact-company" className="eyebrow">
              Company <span className="normal-case tracking-normal">(optional)</span>
            </label>
            <input
              id="contact-company"
              name="company"
              maxLength={limits.company}
              autoComplete="organization"
              className={`${inputClass} h-11`}
            />
          </div>

          <fieldset className="field sm:col-span-2">
            <legend className="eyebrow">
              What&apos;s it about? <span className="normal-case tracking-normal">(optional, pick any)</span>
            </legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {contactForm.topics.map((topic) => (
                <label
                  key={topic}
                  className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-md border border-line px-3 text-sm text-muted transition-colors duration-200 hover:border-line-strong hover:text-fg has-checked:border-accent/60 has-checked:bg-accent-soft has-checked:text-fg has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
                >
                  <input type="checkbox" name="topic" value={topic} className="peer sr-only" />
                  {/* Square marker, since these are checkboxes (more than one can be picked). */}
                  <span aria-hidden className="size-1.5 shrink-0 rounded-[1px] bg-line-strong transition-colors peer-checked:bg-accent" />
                  {topic}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="field sm:col-span-2">
            <label htmlFor="contact-message" className="eyebrow">
              Message
            </label>
            <textarea
              id="contact-message"
              name="message"
              required
              maxLength={limits.message}
              rows={6}
              placeholder="What are you building, and where is it stuck?"
              className={`${inputClass} min-h-36 resize-y py-3 leading-relaxed`}
            />
          </div>

          {/* Honeypot: off-screen and skipped by keyboard and screen readers. */}
          <div aria-hidden className="absolute -left-[9999px] size-px overflow-hidden">
            <label>
              Website
              <input type="text" name="website" tabIndex={-1} autoComplete="off" />
            </label>
          </div>

          {/* Beside the control that failed, not 600px below it. No entrance animation:
              an error that fades in is an error someone styled. */}
          {status === "error" && (
            <p role="alert" className="text-sm leading-relaxed text-fg sm:col-span-2">
              Your message couldn&apos;t be sent. Check your connection and try again, or email me at{" "}
              <a href={`mailto:${links.email}`} className="underline decoration-line-strong underline-offset-4 hover:decoration-fg">
                {links.email}
              </a>
              .
            </p>
          )}

          <div className="flex flex-col-reverse gap-4 border-t border-line pt-6 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs leading-relaxed text-subtle">
              Sent straight to my inbox. I only use your details to reply.
            </p>
            <button
              type="submit"
              disabled={sending}
              className="group inline-flex h-11 shrink-0 items-center justify-center gap-2 self-start rounded-full bg-accent px-5 font-medium text-accent-ink transition-[background-color,scale] duration-300 ease-out-expo hover:bg-accent/90 active:scale-[0.97] disabled:cursor-progress disabled:opacity-70 sm:self-auto"
            >
              {sending ? "Sending…" : "Send message"}
              <svg
                aria-hidden
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="size-4 transition-transform duration-300 ease-out-expo group-hover:translate-x-0.5 group-focus-visible:translate-x-0.5"
              >
                <path d="M3 8h10M9 4l4 4-4 4" />
              </svg>
            </button>
          </div>

        </div>
      </form>

      {sent && (
        // Covers the form from under the header bar down. `top-11` tracks the header's
        // h-11; bg-surface is opaque and the root clips, so nothing bleeds through.
        // Entry only: clicking "Send another message" means you want the form back now.
        <div className="absolute inset-x-0 top-11 bottom-0 bg-surface p-5 transition-[opacity,translate] duration-450 ease-out-expo md:p-8 starting:translate-y-2 starting:opacity-0">
          <h3 ref={doneHeading} tabIndex={-1} className="text-title outline-none">
            Thanks{sender.name ? `, ${sender.name}` : ""}. Your message is on its way.
          </h3>
          <p className="mt-3 max-w-[48ch] text-[15px] leading-relaxed text-muted">
            I&apos;ll get back to you{sender.email ? ` at ${sender.email}` : ""} as soon as I can.
          </p>
          <button
            type="button"
            onClick={() => {
              returning.current = true;
              setStatus("idle");
            }}
            className="mt-8 inline-flex h-10 items-center rounded-md border border-line-strong px-4 font-mono text-xs text-muted transition-[color,border-color,scale] duration-200 hover:border-fg/30 hover:text-fg focus-visible:text-fg active:scale-[0.97]"
          >
            Send another message
          </button>
        </div>
      )}
    </div>
  );
}
