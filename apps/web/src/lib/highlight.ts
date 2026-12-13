import hljs from "highlight.js/lib/core";
import bash from "highlight.js/lib/languages/bash";
import css from "highlight.js/lib/languages/css";
import javascript from "highlight.js/lib/languages/javascript";
import json from "highlight.js/lib/languages/json";
import typescript from "highlight.js/lib/languages/typescript";
import xml from "highlight.js/lib/languages/xml";

hljs.registerLanguage("bash", bash);
hljs.registerLanguage("css", css);
hljs.registerLanguage("javascript", javascript);
hljs.registerLanguage("json", json);
hljs.registerLanguage("typescript", typescript);
hljs.registerLanguage("xml", xml);

const ALIAS: Record<string, string> = {
  sh: "bash",
  shell: "bash",
  js: "javascript",
  jsx: "typescript",
  ts: "typescript",
  tsx: "typescript",
  html: "xml",
  vue: "xml",
};

export const LABEL: Record<string, string> = {
  bash: "Terminal",
  css: "CSS",
  javascript: "JavaScript",
  json: "JSON",
  typescript: "TypeScript",
  xml: "HTML",
};

export const resolveLang = (lang?: string) => {
  const l = (lang ?? "").toLowerCase();
  const name = ALIAS[l] ?? l;
  return hljs.getLanguage(name) ? name : undefined;
};

/** Highlighted HTML for a code string. Falls back to escaped plain text for an unknown language. */
export function highlight(code: string, lang?: string): string {
  const name = resolveLang(lang);
  if (name) return hljs.highlight(code, { language: name, ignoreIllegals: true }).value;
  return code.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
