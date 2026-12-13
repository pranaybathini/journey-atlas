import { highlight, LABEL, resolveLang } from "@/lib/highlight";
import { CopyButton } from "./CopyButton";

/** A code sample with a language label, syntax colours, a copy button and sideways scrolling for long lines. */
export function CodeBlock({
  code,
  lang,
  className = "",
}: {
  code: string;
  lang?: string;
  className?: string;
}) {
  const text = code.replace(/\n$/, "");
  const name = resolveLang(lang);
  return (
    <figure
      className={`code-block not-prose min-w-0 overflow-hidden rounded-[3px] bg-code text-code-fg ${className}`}
    >
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2">
        <span className="text-xs font-medium tracking-wide text-white/55">
          {name ? LABEL[name] : "Text"}
        </span>
        <CopyButton text={text} />
      </div>
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable code block must be focusable so keyboard users can scroll it */}
      <pre tabIndex={0} className="overflow-x-auto p-4 font-mono text-[13px] leading-6">
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: highlight.js escapes the text and the code comes from our own content */}
        <code className="hljs" dangerouslySetInnerHTML={{ __html: highlight(text, lang) }} />
      </pre>
    </figure>
  );
}
