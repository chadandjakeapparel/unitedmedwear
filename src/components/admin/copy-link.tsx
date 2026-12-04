"use client";

import { useState } from "react";

export function CopyCustomerLink({ token }: { token: string }) {
  const [copied, setCopied] = useState(false);
  const path = `/order/${token}`;
  return (
    <div className="copy-link">
      <a className="mono" href={path} rel="noreferrer" target="_blank">Open customer page ↗</a>
      <button
        className="button button-small"
        onClick={async () => {
          await navigator.clipboard.writeText(`${window.location.origin}${path}`);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
        type="button"
      >
        {copied ? "Copied" : "Copy link"}
      </button>
    </div>
  );
}
