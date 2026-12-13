"use client";
import { useState } from "react";

export function CopyButton({ text, className = "" }: { text: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        } catch {
          /* clipboard blocked: the code stays selectable */
        }
      }}
      className={`cursor-pointer rounded-md border border-white/15 bg-white/10 px-2.5 py-1 text-xs font-semibold text-white/85 transition-colors hover:bg-white/20 hover:text-white ${className}`}
    >
      <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
    </button>
  );
}
