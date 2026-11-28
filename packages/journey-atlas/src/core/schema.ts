import { z } from "zod";
import { JourneyContentError, pathToString } from "./errors";
import { BUILT_IN_MODES, ICON_NAMES } from "./modes";

export const SCHEMA_VERSION = 1;

export type StopId = string;
export type ModeId = string;

const ID_RE = /^[a-z0-9-]+$/;

/** http(s) URLs, or root-relative asset paths. Everything else (javascript:, data:, ...) is rejected. */
function isSafeUrl(u: string): boolean {
  if (u.startsWith("/") && !u.startsWith("//")) return true;
  try {
    const p = new URL(u).protocol;
    return p === "http:" || p === "https:";
  } catch {
    return false;
  }
}
const httpUrl = z
  .string()
  .refine(isSafeUrl, { message: 'URL must be http(s) or start with a single "/"' });

const lat = z.number().min(-90).max(90);
const lon = z.number().min(-180).max(180);

export const IconNameSchema = z.enum(ICON_NAMES);
export const PoseSchema = z.enum(["wave", "point", "thumbsUp", "yes", "idle", "dance"]);
export type Pose = z.infer<typeof PoseSchema>;

const PhotoSchema = z.object({
  url: httpUrl,
  credit: z.string().optional(),
  license: z.string().optional(),
  lat: lat.optional(),
  lon: lon.optional(),
});

const StopSchema = z.object({
  label: z.string().min(1),
  short: z.string().optional(),
  lat,
  lon,
  icon: IconNameSchema.optional(),
  labelSide: z.enum(["left", "right"]).optional(),
  photos: z.array(PhotoSchema).optional(),
});

const ViewSpecSchema = z.union([
  z.literal("world"),
  z.object({ lat, lon, range: z.number().positive(), tilt: z.number().min(0).max(90) }),
  z.object({
    stop: z.string(),
    range: z.number().positive(),
    tilt: z.number().min(0).max(90),
    offset: z.object({ toward: z.string(), fraction: z.number().min(0).max(1) }).optional(),
  }),
]);

const ChapterSchema = z.object({
  stop: z.string().optional(),
  mode: z.string(),
  when: z.string(),
  title: z.string(),
  where: z.string(),
  lines: z.array(z.string()).min(1),
  tools: z.array(z.string()).optional(),
  distance: z.string().optional(),
  poses: z.array(PoseSchema).optional(),
  view: ViewSpecSchema,
});

const LegSchema = z.object({
  from: z.string(),
  to: z.string(),
  mode: z.string(),
  chapters: z.tuple([z.number().int().min(0), z.number().int().min(0)]).optional(),
  via: z.array(z.tuple([lat, lon])).optional(),
  arc: z.number().optional(),
  bend: z.number().optional(),
  km: z.number().positive().optional(),
});

const AreaSchema = z.object({ id: z.string().regex(ID_RE), label: z.string(), lat, lon });

const ProfileSchema = z.object({
  title: z.string().min(1),
  subtitle: z.string().optional(),
  links: z.array(z.object({ label: z.string(), url: httpUrl })).optional(),
});

const ModeDefSchema = z.object({
  label: z.string(),
  emoji: z.string(),
  icon: IconNameSchema.optional(),
});

const BaseSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  profile: ProfileSchema,
  stops: z.record(z.string().regex(ID_RE, 'Stop ids may use only a-z, 0-9 and "-"'), StopSchema),
  chapters: z.array(ChapterSchema).min(1),
  legs: z.array(LegSchema).optional(),
  areas: z.array(AreaSchema).optional(),
  modes: z.record(z.string().regex(ID_RE), ModeDefSchema).optional(),
});

export const JourneyContentSchema = BaseSchema.superRefine((doc, ctx) => {
  const bad = (path: (string | number)[], message: string) =>
    ctx.addIssue({ code: "custom", path, message });
  const hasStop = (id: string) => Object.hasOwn(doc.stops, id);
  const modeOk = (id: string) =>
    Object.hasOwn(BUILT_IN_MODES, id) || (doc.modes !== undefined && Object.hasOwn(doc.modes, id));
  const n = doc.chapters.length;

  doc.chapters.forEach((c, i) => {
    if (c.stop !== undefined && !hasStop(c.stop))
      bad(["chapters", i, "stop"], `Unknown stop "${c.stop}"`);
    if (!modeOk(c.mode)) bad(["chapters", i, "mode"], `Unknown mode "${c.mode}"`);
    const v = c.view;
    if (typeof v === "object" && "stop" in v) {
      if (!hasStop(v.stop)) bad(["chapters", i, "view", "stop"], `Unknown stop "${v.stop}"`);
      if (v.offset && !hasStop(v.offset.toward)) {
        bad(["chapters", i, "view", "offset", "toward"], `Unknown stop "${v.offset.toward}"`);
      }
    }
  });

  let prevStart = -1;
  doc.legs?.forEach((leg, i) => {
    if (!hasStop(leg.from)) bad(["legs", i, "from"], `Unknown stop "${leg.from}"`);
    if (!hasStop(leg.to)) bad(["legs", i, "to"], `Unknown stop "${leg.to}"`);
    if (!modeOk(leg.mode)) bad(["legs", i, "mode"], `Unknown mode "${leg.mode}"`);
    if (leg.chapters) {
      const [a, b] = leg.chapters;
      if (a >= b || b > n - 1) {
        bad(
          ["legs", i, "chapters"],
          `Chapter range [${a}, ${b}] must be ordered and within 0..${n - 1}`,
        );
      } else if (a < prevStart) {
        bad(
          ["legs", i, "chapters"],
          `Legs must be sorted by starting chapter; ${a} comes after ${prevStart}`,
        );
      } else {
        prevStart = a;
      }
    } else if (hasStop(leg.to) && !doc.chapters.some((c, ci) => ci >= 1 && c.stop === leg.to)) {
      bad(["legs", i, "to"], `No chapter at stop "${leg.to}" to derive this leg's chapters from`);
    }
  });
});

export type JourneyContent = z.infer<typeof JourneyContentSchema>;
export type Stop = z.infer<typeof StopSchema>;
export type Photo = z.infer<typeof PhotoSchema>;
export type ViewSpec = z.infer<typeof ViewSpecSchema>;
export type Chapter = z.infer<typeof ChapterSchema>;
export type Leg = z.infer<typeof LegSchema>;
export type Area = z.infer<typeof AreaSchema>;
export type Profile = z.infer<typeof ProfileSchema>;

export function parseContent(input: unknown): JourneyContent {
  const r = JourneyContentSchema.safeParse(input);
  if (r.success) return r.data;
  throw new JourneyContentError(
    r.error.issues.map((i) => ({ path: pathToString(i.path), message: i.message })),
  );
}

export function toJsonSchema(): object {
  return z.toJSONSchema(BaseSchema);
}
