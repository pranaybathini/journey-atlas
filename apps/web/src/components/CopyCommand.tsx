"use client";
import { useState } from "react";

/** A one-line shell command with a copy button. */
export function CopyCommand({ command, className = "" }: { command: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div
      className={`flex items-center gap-3 rounded-[3px] bg-code py-1.5 pr-1.5 pl-4 font-mono text-sm text-code-fg ${className}`}
    >
      <span aria-hidden className="text-white/45">
        $
      </span>
      <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap">{command}</code>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(command);
            setCopied(true);
            setTimeout(() => setCopied(false), 1600);
          } catch {}
        }}
        className="h-9 shrink-0 cursor-pointer rounded-[3px] bg-white/10 px-4 text-xs font-semibold text-white transition-colors hover:bg-white/20"
      >
        <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
      </button>
    </div>
  );
}
