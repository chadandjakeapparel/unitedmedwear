"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

// Posts a message (or, for admins, an internal note) and refreshes the page.
export function MessageForm({
  endpoint,
  placeholder,
  allowInternal = false,
}: {
  endpoint: string;
  placeholder: string;
  allowInternal?: boolean;
}) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [internal, setInternal] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!message.trim()) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, internal }),
      });
      const result = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Your message didn't send. Please try again.");
      setMessage("");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Your message didn't send.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="message-form" onSubmit={(e) => void submit(e)}>
      {allowInternal ? (
        <div className="segmented" role="radiogroup" aria-label="Who sees this">
          <label>
            <input checked={!internal} name="visibility" onChange={() => setInternal(false)} type="radio" />
            <span>Message customer</span>
          </label>
          <label>
            <input checked={internal} name="visibility" onChange={() => setInternal(true)} type="radio" />
            <span>Internal note</span>
          </label>
        </div>
      ) : null}
      <label className="field">
        <span className="visually-hidden">{internal ? "Internal note" : "Message"}</span>
        <textarea
          maxLength={4000}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={internal ? "Only admins see this note." : placeholder}
          rows={3}
          value={message}
        />
      </label>
      {error ? <p className="ds-error" role="alert">{error}</p> : null}
      <button className="button button-primary" disabled={busy || !message.trim()} type="submit">
        {busy ? "Sending…" : internal ? "Save note" : "Send message"}
      </button>
    </form>
  );
}
