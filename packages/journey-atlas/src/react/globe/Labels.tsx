import { MapPin } from "lucide-react";
import { BUILT_IN_MODES, type ModeDef } from "../../core";
import { cn } from "../cn";
import { resolveIcon } from "../icons";
import { useJourney } from "../useJourney";

export type Bind = (key: string) => (el: HTMLElement | null) => void;

const FALLBACK_EMOJI = "📍";

/**
 * DOM labels that ride on top of the canvas: a pin and name per stop, area names, and the
 * traveller with an odometer once the story has a leg. The scene positions each one every
 * frame through the elements `bind` collects (keys `stop:id`, `area:id`, `traveller`, `odometer`).
 */
export function Labels({ bind, leg }: { bind: Bind; leg: number }) {
  const journey = useJourney();
  const { stops, areas, modes } = journey.content;
  const mode = journey.legs[leg]?.mode;
  const defs: Readonly<Record<string, ModeDef | undefined>> = BUILT_IN_MODES;
  const own = mode !== undefined && modes && Object.hasOwn(modes, mode) ? modes[mode] : undefined;
  const emoji =
    own?.emoji ??
    (mode !== undefined && Object.hasOwn(defs, mode) ? defs[mode]?.emoji : undefined) ??
    FALLBACK_EMOJI;

  return (
    <>
      {areas?.map((a) => (
        <div
          key={a.id}
          ref={bind(`area:${a.id}`)}
          data-area={a.id}
          className="invisible absolute left-0 top-0"
        >
          <span className="block -translate-x-1/2 -translate-y-1/2 whitespace-nowrap text-[11px] font-semibold uppercase tracking-[0.28em] text-white/70 [text-shadow:0_1px_8px_rgb(0_0_0/0.7)] sm:text-xs">
            {a.label}
          </span>
        </div>
      ))}
      {Object.entries(stops).map(([id, stop]) => {
        const Pin = resolveIcon(stop.icon, MapPin);
        const side = stop.labelSide ?? "right";
        return (
          <div
            key={id}
            ref={bind(`stop:${id}`)}
            data-stop={id}
            className="invisible absolute left-0 top-0"
          >
            <span className="absolute -left-[13px] -top-[34px] flex h-[26px] w-[26px] items-center justify-center rounded-full bg-[#0b1a1f]/85 text-[#5ef2d6] ring-1 ring-[#5ef2d6]/60 backdrop-blur-sm">
              <Pin className="h-[14px] w-[14px]" strokeWidth={2.2} />
            </span>
            <span className="absolute -left-px -top-[8px] h-[8px] w-[2px] rounded-full bg-[#5ef2d6]/70" />
            <span
              data-label
              data-side={side}
              className={cn(
                "absolute -top-[32px] whitespace-nowrap rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-medium text-white ring-1 ring-white/15 backdrop-blur-sm sm:text-xs",
                side === "left" ? "right-[18px]" : "left-[18px]",
              )}
            >
              {stop.short ? (
                <>
                  <span className="sm:hidden">{stop.short}</span>
                  <span className="hidden sm:inline">{stop.label}</span>
                </>
              ) : (
                stop.label
              )}
            </span>
          </div>
        );
      })}
      {journey.legs.length > 0 && (
        <div ref={bind("traveller")} data-traveller className="invisible absolute left-0 top-0">
          <span className="absolute -left-[21px] -top-[86px] flex h-[42px] w-[42px] items-center justify-center rounded-full bg-white/95 shadow-[0_0_0_3px_#5ef2d6,0_0_24px_rgb(94_242_214/0.55)] motion-safe:animate-[journey-bob_1.4s_ease-in-out_infinite]">
            <span className="text-[22px] leading-none">{emoji}</span>
          </span>
          <span className="absolute -left-[6px] -top-[41px] h-0 w-0 border-x-[6px] border-t-[8px] border-x-transparent border-t-[#5ef2d6]" />
          <span
            ref={bind("odometer")}
            className="absolute -top-[112px] left-0 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/70 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#5ef2d6] ring-1 ring-[#5ef2d6]/40 backdrop-blur-sm"
          />
        </div>
      )}
    </>
  );
}
