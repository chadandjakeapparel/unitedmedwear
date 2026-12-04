"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function LoginForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const response = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    }).catch(() => null);
    if (response?.ok) {
      router.replace("/admin");
      router.refresh();
      return;
    }
    const result = (await response?.json().catch(() => ({}))) as { error?: string } | undefined;
    setError(result?.error ?? "Couldn't reach the server. Try again.");
    setBusy(false);
  }

  return (
    <form className="admin-login-form" onSubmit={(e) => void submit(e)}>
      <label className="field">
        <span className="mono">Admin password</span>
        <input
          autoComplete="current-password"
          autoFocus
          onChange={(e) => setPassword(e.target.value)}
          required
          type="password"
          value={password}
        />
      </label>
      {error ? <p className="ds-error" role="alert">{error}</p> : null}
      <button className="button button-primary" disabled={busy || !password} type="submit">
        {busy ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
