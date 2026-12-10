import { AnimatePresence, motion } from "framer-motion";
import { ExternalLink, X } from "lucide-react";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import type { Photo } from "../../core";
import { lazyClient } from "../lazy";

const PhotoSphere = lazyClient<{ url: string; reduce: boolean }>(() => import("../PhotoSphere"));

export type OpenPhoto = { photo: Photo; label: string };

/** A photo in a modal: full size with its credit, or a 360° sphere to look around when flagged `pano`. */
export function PhotoViewer({
  open,
  reduce,
  onClose,
}: {
  open: OpenPhoto | null;
  reduce: boolean;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0 : 0.2 }}
          onClick={onClose}
          // biome-ignore lint/a11y/useSemanticElements: an animated overlay; <dialog> would fight the exit animation
          role="dialog"
          aria-modal="true"
          aria-label="Photo"
        >
          <motion.figure
            initial={reduce ? false : { scale: 0.96, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-3xl overflow-hidden rounded-2xl bg-black ring-1 ring-white/15"
            onClick={(e) => e.stopPropagation()}
          >
            {open.photo.pano ? (
              <div
                className="relative aspect-[4/3] w-full sm:aspect-[16/9]"
                role="img"
                aria-label={`360° view of ${open.label}`}
              >
                <PhotoSphere url={open.photo.url} reduce={reduce} />
                <span className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/55 px-3 py-1 text-[11px] text-white/85">
                  Drag to look around
                </span>
              </div>
            ) : (
              <img src={open.photo.url} alt={open.label} className="h-auto w-full" />
            )}
            <figcaption className="flex flex-col gap-1 px-4 py-3 text-xs text-white/70 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
              <span className="min-w-0">
                <span className="font-semibold text-white">{open.label}</span>
                {(open.photo.credit || open.photo.license) && (
                  <span className="block truncate">
                    {[open.photo.credit, open.photo.license].filter(Boolean).join(" · ")}
                  </span>
                )}
              </span>
              {/^https?:/.test(open.photo.url) && (
                <a
                  href={open.photo.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 font-semibold text-white hover:underline"
                >
                  Source <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </figcaption>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white ring-1 ring-white/20"
            >
              <X className="h-4 w-4" />
            </button>
          </motion.figure>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
