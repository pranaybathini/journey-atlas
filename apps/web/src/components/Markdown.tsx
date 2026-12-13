import Link from "next/link";
import type { ReactElement } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { CodeBlock } from "./CodeBlock";

const text = (node: unknown): string =>
  typeof node === "string"
    ? node
    : Array.isArray(node)
      ? node.map(text).join("")
      : node && typeof node === "object" && "props" in node
        ? text((node as ReactElement<{ children?: unknown }>).props.children)
        : "";

/** Renders a markdown body. Code blocks get colours and a copy button, internal links use the router and external links open in a new tab. */
export function Markdown({ children, className = "" }: { children: string; className?: string }) {
  return (
    <div className={`prose-site ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href = "", children: c }) =>
            href.startsWith("/") || href.startsWith("#") ? (
              <Link href={href}>{c}</Link>
            ) : (
              <a href={href} target="_blank" rel="noopener noreferrer">
                {c}
              </a>
            ),
          pre: ({ children: c }) => {
            const code = (Array.isArray(c) ? c[0] : c) as ReactElement<{
              className?: string;
              children?: unknown;
            }>;
            const lang = /language-(\w+)/.exec(code?.props?.className ?? "")?.[1];
            return <CodeBlock code={text(code?.props?.children)} lang={lang} />;
          },
          // A paragraph that only holds a picture becomes the figure itself, because a figure cannot sit inside a paragraph.
          p: ({ node, children: c }) => {
            const only =
              node?.children?.length === 1 ? (node.children[0] as { tagName?: string }) : null;
            return only?.tagName === "img" ? <>{c}</> : <p>{c}</p>;
          },
          img: ({ src, alt }) => {
            const url = typeof src === "string" ? src : "";
            return (
              <figure className="my-8">
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Open the full size image"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={url}
                    alt={alt ?? ""}
                    loading="lazy"
                    className="w-full cursor-pointer rounded-[3px] border border-edge bg-surface shadow-hard"
                  />
                </a>
              </figure>
            );
          },
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
