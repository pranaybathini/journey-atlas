"use client";

import { compileJourney, lintJourney, parseContent } from "journey-atlas";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PRESETS } from "@/lib/journeys";
import { BrowserFrame } from "./BrowserFrame";

type Check = { ok: true; content: unknown; warnings: string[] } | { ok: false; errors: string[] };

function check(text: string): Check {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    return { ok: false, errors: [`The file is not valid JSON. ${(e as Error).message}`] };
  }
  try {
    const content = parseContent(raw);
    const warnings = lintJourney(compileJourney(content)).map((w) => w.message);
    return { ok: true, content: raw, warnings };
  } catch (e) {
    const issues = (e as { issues?: { path: string; message: string }[] }).issues;
    return {
      ok: false,
      errors: issues?.length
        ? issues.slice(0, 6).map((i) => `${i.path || "journey"}: ${i.message}`)
        : [(e as Error).message],
    };
  }
}

const pretty = (v: unknown) => JSON.stringify(v, null, 2);

export function Playground() {
  const [presetId, setPresetId] = useState(PRESETS[0]?.id ?? "honeymoon");
  const [text, setText] = useState(() => pretty(PRESETS[0]?.content));
  const [theme, setTheme] = useState<"day" | "night">("day");
  const [narrator, setNarrator] = useState<"guide" | "emoji" | "pet" | "none">("guide");
  const [flat, setFlat] = useState(false);
  const [tiles, setTiles] = useState(true);
  const [look, setLook] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const ready = useRef(false);

  const result = useMemo(() => check(text), [text]);
  const lastGood = useRef<unknown>(null);
  if (result.ok) lastGood.current = result.content;

  const send = useCallback(() => {
    if (!ready.current || !lastGood.current) return;
    frame.current?.contentWindow?.postMessage(
      {
        type: "journey-playground",
        content: lastGood.current,
        options: {
          theme,
          narrator,
          renderer: flat ? "flat" : "auto",
          tiles,
          freeLook: look,
        },
      },
      window.location.origin,
    );
  }, [theme, narrator, flat, tiles, look]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      if ((e.data as { type?: string })?.type === "journey-playground-ready") {
        ready.current = true;
        send();
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [send]);

  // Send valid content after a short pause, so typing does not rebuild the globe on every key.
  useEffect(() => {
    if (!result.ok) return;
    const t = setTimeout(send, 400);
    return () => clearTimeout(t);
  }, [result, send]);

  const choose = (id: string) => {
    const p = PRESETS.find((x) => x.id === id);
    if (!p) return;
    setPresetId(id);
    setText(pretty(p.content));
    setTheme(p.theme);
    setNarrator(p.narrator);
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "journey.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
      <div className="grid min-w-0 grid-cols-1 gap-6">
        <fieldset className="grid gap-3">
          <legend className="mb-1 text-sm font-semibold">Start from a story</legend>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={presetId === p.id}
                onClick={() => choose(p.id)}
                className="chip"
              >
                {p.name}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-2">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="json" className="text-sm font-semibold">
              journey.json
            </label>
            <button type="button" onClick={download} className="chip !min-h-9">
              Download
            </button>
          </div>
          <textarea
            id="json"
            value={text}
            onChange={(e) => setText(e.target.value)}
            spellCheck={false}
            aria-describedby="json-status"
            className="h-[420px] w-full resize-y rounded-[3px] border border-edge bg-code p-4 font-mono text-[13px] leading-6 text-code-fg focus:border-accent focus:outline-none"
          />
          <div id="json-status" role="status" className="min-h-14 text-sm">
            {result.ok ? (
              <div>
                <p className="font-medium text-[#8fe0b0]">The journey is valid.</p>
                {result.warnings.map((w) => (
                  <p key={w} className="mt-1 text-fg-muted">
                    {w}
                  </p>
                ))}
              </div>
            ) : (
              <div>
                <p className="font-medium text-[#ff9b8e]">Fix this to update the globe.</p>
                {result.errors.map((e) => (
                  <p key={e} className="mt-1 text-fg-muted">
                    {e}
                  </p>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-5 lg:sticky lg:top-24">
        <BrowserFrame url="your-site.example/journey">
          <iframe
            ref={frame}
            src="/embed/live"
            title="Live journey preview"
            className="block h-[560px] w-full border-0 bg-bg lg:h-[640px]"
            onLoad={() => {
              ready.current = true;
              send();
            }}
          />
        </BrowserFrame>
        <div className="flex flex-wrap gap-2">
          {(["day", "night"] as const).map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={theme === t}
              onClick={() => setTheme(t)}
              className="chip capitalize"
            >
              {t}
            </button>
          ))}
          <span className="mx-1 w-px self-stretch bg-line" aria-hidden />
          {(
            [
              ["guide", "Icon guide"],
              ["emoji", "Emoji guide"],
              ["pet", "Buddy guide"],
              ["none", "Text card"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={narrator === id}
              onClick={() => setNarrator(id)}
              className="chip"
            >
              {label}
            </button>
          ))}
          <span className="mx-1 w-px self-stretch bg-line" aria-hidden />
          <button
            type="button"
            aria-pressed={flat}
            onClick={() => setFlat((v) => !v)}
            className="chip"
          >
            Flat map
          </button>
          <button
            type="button"
            aria-pressed={tiles}
            onClick={() => setTiles((v) => !v)}
            className="chip"
          >
            Sharp tiles
          </button>
          <button
            type="button"
            aria-pressed={look}
            onClick={() => setLook((v) => !v)}
            className="chip"
          >
            Drag the globe
          </button>
        </div>
        <p className="text-sm leading-6 text-fg-subtle">
          Scroll or use the arrow keys inside the window to move through the story. Edit a place
          name or change a latitude and the globe follows once the file is valid.
        </p>
      </div>
    </div>
  );
}
