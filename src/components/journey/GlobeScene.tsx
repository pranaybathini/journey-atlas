'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import type { MotionValue } from 'framer-motion';
import type { Line2 } from 'three-stdlib';
import { AREAS, CHAPTERS, LEGS, STOPS, legT, activeLeg, formatKm, type StopId } from './chapters';
import {
  EXAG, R, arcPoints, cumulative, decodePatch, dir, mercY, invMercY, pointAt, surfaceRadius, toLatLon, viewAt,
  type JourneyData, type Patch,
} from './geo';

export type SceneProps = {
  c: MotionValue<number>;
  labels: React.RefObject<Map<string, HTMLElement>>;
  compact: boolean;
  onReady: () => void;
};

const VIEWS = CHAPTERS.map((ch) => ch.view);
/**
 * Phones see the map only in the strip between the header and the story card, too little for
 * a whole leg: there the camera leans onto the chapter's own stop, so it is always in frame.
 */
const PHONE_VIEWS = CHAPTERS.map(({ view, photos }) => {
  if (!photos) return view;
  const s = STOPS[photos];
  // the walk and ride from home are short enough to keep both ends in the strip above the card
  const k = view.range < 10 ? 0.4 : 0.8;
  return { ...view, lat: view.lat + (s.lat - view.lat) * k, lon: view.lon + (s.lon - view.lon) * k };
});
const HEADER = 64;
const _head = new THREE.Vector3();
const SUN = new THREE.Vector3(-0.35, 0.75, 0.6).normalize();
const ROUTE = new THREE.Color('#5ef2d6');
const HAZE = new THREE.Color('#9fb8d4');

/* ------------------------------------------------------------------ */
/* Shaders                                                              */
/* ------------------------------------------------------------------ */

const terrainVertex = /* glsl */ `
  attribute vec2 aLonLat;
  varying vec2 vUv;
  varying vec2 vLonLat;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  void main() {
    vUv = uv;
    vLonLat = aLonLat;
    vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    // modelViewMatrix is composed on the CPU in double precision, which keeps close-ups steady
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const terrainFragment = /* glsl */ `
  uniform sampler2D map;
  uniform vec4 holes[4];
  uniform int holeCount;
  uniform float edge;
  uniform vec3 sun;
  uniform vec3 haze;
  uniform float hazeDist;
  uniform float fade;
  varying vec2 vUv;
  varying vec2 vLonLat;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  void main() {
    // finer patches draw here instead
    for (int i = 0; i < 4; i++) {
      if (i < holeCount) {
        vec4 h = holes[i];
        if (vLonLat.x > h.x && vLonLat.x < h.z && vLonLat.y > h.y && vLonLat.y < h.w) discard;
      }
    }
    vec3 col = texture2D(map, vUv).rgb;
    vec3 up = normalize(vWorld);
    vec3 n = normalize(vNormalW);
    // hillshade relative to flat ground, so the satellite colours stay honest on the plains
    float relief = clamp(1.0 + 1.8 * (dot(n, sun) - dot(up, sun)), 0.55, 1.4);
    float day = 0.8 + 0.3 * max(dot(up, sun), 0.0);
    col *= relief * day;
    float d = distance(cameraPosition, vWorld);
    col = mix(col, haze, (1.0 - exp(-d / hazeDist)) * 0.4);
    vec2 e = min(vUv, 1.0 - vUv);
    float a = smoothstep(0.0, edge, min(e.x, e.y));
    gl_FragColor = vec4(col, a * fade);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const globeVertex = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const globeFragment = /* glsl */ `
  uniform sampler2D map;
  uniform vec4 hole;
  uniform vec3 sun;
  varying vec3 vWorld;
  const float PI = 3.14159265;
  void main() {
    vec3 d = normalize(vWorld);
    float lon = atan(d.x, d.z);
    float lat = asin(clamp(d.y, -1.0, 1.0));
    vec2 ll = vec2(lon, lat) * (180.0 / PI);
    if (ll.x > hole.x && ll.x < hole.z && ll.y > hole.y && ll.y < hole.w) discard;
    vec3 col = texture2D(map, vec2(lon / (2.0 * PI) + 0.5, lat / PI + 0.5)).rgb;
    float light = 0.25 + 0.9 * max(dot(d, sun), 0.0);
    vec3 v = normalize(cameraPosition - vWorld);
    float rim = pow(1.0 - max(dot(d, v), 0.0), 5.0);
    col = col * light + vec3(0.45, 0.65, 1.0) * rim * 0.18 * max(dot(d, sun) + 0.3, 0.0);
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const atmosphereFragment = /* glsl */ `
  uniform float strength;
  varying vec3 vWorld;
  void main() {
    vec3 n = normalize(vWorld);
    vec3 v = normalize(cameraPosition - vWorld);
    float rim = pow(clamp(1.0 - abs(dot(n, v)), 0.0, 1.0), 6.0);
    float lit = smoothstep(-0.35, 0.6, dot(n, normalize(vec3(-0.35, 0.75, 0.6))));
    gl_FragColor = vec4(vec3(0.5, 0.7, 1.0) * rim * strength * (0.25 + 0.75 * lit), 1.0);
  }
`;

const beamVertex = /* glsl */ `
  varying float vY;
  void main() {
    vY = uv.y;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const beamFragment = /* glsl */ `
  uniform vec3 color;
  uniform float strength;
  varying float vY;
  void main() {
    gl_FragColor = vec4(color * pow(1.0 - vY, 1.6) * strength, 1.0);
  }
`;

/* ------------------------------------------------------------------ */
/* Data loading                                                         */
/* ------------------------------------------------------------------ */

type Loaded = { patches: Patch[]; data: JourneyData };

function useJourneyData() {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  useEffect(() => {
    let live = true;
    fetch('/journey/data.json')
      .then((r) => r.json())
      .then((data: JourneyData) => {
        if (live) setLoaded({ data, patches: data.patches.map(decodePatch) });
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  return loaded;
}

/** Textures load in order so the globe and India show first, then the close-ups. */
function useTextures(urls: string[], onFirst?: () => void) {
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const [tex, setTex] = useState<Record<string, THREE.Texture>>({});
  const key = urls.join('|');
  useEffect(() => {
    let live = true;
    const loader = new THREE.TextureLoader();
    const made: THREE.Texture[] = [];
    (async () => {
      for (const url of key.split('|')) {
        if (!url) continue;
        try {
          const t = await loader.loadAsync(url);
          if (!live) return t.dispose();
          t.colorSpace = THREE.SRGBColorSpace;
          t.anisotropy = gl.capabilities.getMaxAnisotropy();
          made.push(t);
          setTex((prev) => ({ ...prev, [url]: t }));
          invalidate();
          if (made.length === 1) onFirst?.();
        } catch {}
      }
    })();
    return () => {
      live = false;
      made.forEach((t) => t.dispose());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, gl, invalidate]);
  return tex;
}

/* ------------------------------------------------------------------ */
/* Scene                                                                */
/* ------------------------------------------------------------------ */

export default function GlobeScene({ c, labels, onReady }: SceneProps) {
  const loaded = useJourneyData();
  const order = ['/journey/earth.webp', ...(loaded ? sortedImages(loaded.patches) : [])];
  const tex = useTextures(loaded ? order : [], onReady);
  const patches = loaded?.patches ?? [];

  return (
    <>
      <color attach="background" args={['#03060d']} />
      <Stars />
      {tex['/journey/earth.webp'] && <Globe map={tex['/journey/earth.webp']} hole={patches.find((p) => p.id === 'india')} />}
      <Atmosphere />
      {patches.map((p) =>
        tex[p.image] ? <TerrainPatch key={p.id} patch={p} map={tex[p.image]} holes={childrenOf(p, patches)} /> : null
      )}
      {loaded && <Routes loaded={loaded} c={c} />}
      {loaded && <Beacons patches={patches} />}
      <Rig c={c} labels={labels} patches={patches} loaded={loaded} />
    </>
  );
}

function sortedImages(patches: Patch[]) {
  const rank = ['india', 'karimnagar-region', 'karimnagar', 'prayagraj-region', 'prayagraj'];
  return [...patches].sort((a, b) => rank.indexOf(a.id) - rank.indexOf(b.id)).map((p) => p.image);
}

/** The fully opaque core of each finer patch nested inside p, in lon/lat. */
function childrenOf(p: Patch, all: Patch[]) {
  return all
    .filter((q) => q.level === p.level + 1 && q.west >= p.west && q.east <= p.east && q.south >= p.south && q.north <= p.north)
    .map(innerRect);
}

function innerRect(q: Patch) {
  const dx = (q.east - q.west) * q.edge;
  const dy = (q.north - q.south) * q.edge;
  return new THREE.Vector4(q.west + dx, q.south + dy, q.east - dx, q.north - dy);
}

/* ------------------------------ sky ------------------------------ */

function Stars() {
  const ref = useRef<THREE.Points>(null);
  const geo = useMemo(() => {
    const n = 2400;
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    // deterministic scatter so the sky does not change between visits
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < n; i++) {
      const u = rnd() * 2 - 1;
      const th = rnd() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      pos.set([s * Math.cos(th), u, s * Math.sin(th)], i * 3);
      const b = 0.35 + rnd() * 0.65;
      col.set([b * 0.9, b * 0.95, b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame(({ camera }) => {
    const p = ref.current;
    if (!p) return;
    p.position.copy(camera.position);
    p.scale.setScalar((camera as THREE.PerspectiveCamera).far * 0.9);
  });
  return (
    <points ref={ref} geometry={geo} frustumCulled={false} renderOrder={-10}>
      <pointsMaterial size={1.6} sizeAttenuation={false} vertexColors depthWrite={false} transparent opacity={0.9} />
    </points>
  );
}

function Globe({ map, hole }: { map: THREE.Texture; hole?: Patch }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: globeVertex,
        fragmentShader: globeFragment,
        uniforms: {
          map: { value: map },
          sun: { value: SUN },
          hole: { value: hole ? innerRect(hole) : new THREE.Vector4(0, 0, 0, 0) },
        },
      }),
    [map, hole]
  );
  useEffect(() => () => mat.dispose(), [mat]);
  return (
    <mesh material={mat} renderOrder={0}>
      <sphereGeometry args={[R, 160, 80]} />
    </mesh>
  );
}

function Atmosphere() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: globeVertex,
        fragmentShader: atmosphereFragment,
        uniforms: { strength: { value: 1 } },
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    []
  );
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame(({ camera }) => {
    const alt = camera.position.length() - R;
    // only a glow from space; down low it would wash the whole frame
    mat.uniforms.strength.value = THREE.MathUtils.smoothstep(alt, 400, 3000) * 0.55;
  });
  return (
    <mesh material={mat} renderOrder={5}>
      <sphereGeometry args={[R * 1.012, 128, 64]} />
    </mesh>
  );
}

/* ---------------------------- terrain ---------------------------- */

/**
 * Sentinel-2 detail layers fade out from 500 km up: at country scale the 2016 mosaic's hazy
 * tiles read as grey rectangles over the Blue Marble layer, and their detail is sub-pixel anyway.
 */
function detailFade(level: number, alt: number) {
  return level === 0 ? 1 : 1 - THREE.MathUtils.smoothstep(alt, 500, 1100);
}

function TerrainPatch({ patch, map, holes }: { patch: Patch; map: THREE.Texture; holes: THREE.Vector4[] }) {
  const { geometry, center } = useMemo(() => buildPatch(patch), [patch]);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: terrainVertex,
        fragmentShader: terrainFragment,
        transparent: true,
        uniforms: {
          map: { value: map },
          holes: { value: [0, 1, 2, 3].map((i) => holes[i] ?? new THREE.Vector4()) },
          holeCount: { value: holes.length },
          edge: { value: patch.edge },
          sun: { value: SUN },
          haze: { value: HAZE },
          hazeDist: { value: 400 },
          fade: { value: 1 },
        },
      }),
    [map, holes, patch.edge]
  );
  useEffect(() => () => mat.dispose(), [mat]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame(({ camera }) => {
    // haze scales with how high we are, so close-ups stay crisp and the subcontinent looks deep
    const alt = Math.max(1, camera.position.length() - R);
    mat.uniforms.hazeDist.value = alt * 14 + 20;
    mat.uniforms.fade.value = detailFade(patch.level, alt);
    // only cut holes once the finer layer fully covers them, or the fade shows the globe through
    mat.uniforms.holeCount.value = detailFade(patch.level + 1, alt) > 0.999 ? holes.length : 0;
  });
  return <mesh geometry={geometry} material={mat} position={center} renderOrder={1 + patch.level} />;
}

function buildPatch(p: Patch) {
  const n = p.n;
  const pos = new Float32Array(n * n * 3);
  const uv = new Float32Array(n * n * 2);
  const ll = new Float32Array(n * n * 2);
  const center = dir((p.north + p.south) / 2, (p.west + p.east) / 2).multiplyScalar(R);
  const my0 = mercY(p.north);
  const my1 = mercY(p.south);
  const v = new THREE.Vector3();
  for (let j = 0; j < n; j++) {
    const lat = invMercY(my0 + ((my1 - my0) * j) / (n - 1));
    for (let i = 0; i < n; i++) {
      const lon = p.west + ((p.east - p.west) * i) / (n - 1);
      const k = j * n + i;
      const h = (p.grid[k] * EXAG) / 1000 + p.lift;
      dir(lat, lon, v).multiplyScalar(R + h).sub(center);
      pos.set([v.x, v.y, v.z], k * 3);
      uv.set([i / (n - 1), 1 - j / (n - 1)], k * 2);
      ll.set([lon, lat], k * 2);
    }
  }
  const idx: number[] = [];
  for (let j = 0; j < n - 1; j++)
    for (let i = 0; i < n - 1; i++) {
      const a = j * n + i;
      idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('aLonLat', new THREE.BufferAttribute(ll, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return { geometry: g, center };
}

/* ----------------------------- routes ---------------------------- */

type BuiltLeg = { pts: THREE.Vector3[]; cum: number[]; center: THREE.Vector3; local: THREE.Vector3[]; dash?: [number, number] };

/** Corner-cutting: keeps the road's shape but softens hairpins the tilted camera exaggerates. */
function chaikin(pts: [number, number][], rounds: number): [number, number][] {
  let out = pts;
  for (let r = 0; r < rounds; r++) {
    const next: [number, number][] = [out[0]];
    for (let i = 0; i < out.length - 1; i++) {
      const [x0, y0] = out[i];
      const [x1, y1] = out[i + 1];
      next.push([0.75 * x0 + 0.25 * x1, 0.75 * y0 + 0.25 * y1], [0.25 * x0 + 0.75 * x1, 0.25 * y0 + 0.75 * y1]);
    }
    next.push(out[out.length - 1]);
    out = next;
  }
  return out;
}

/** Height above ground along a long line: on the ground at both ends (the close-ups), raised in between. */
function taperedLift(coords: [number, number][], top: number) {
  const along = [0];
  for (let i = 1; i < coords.length; i++)
    along.push(along[i - 1] + Math.hypot(coords[i][0] - coords[i - 1][0], coords[i][1] - coords[i - 1][1]));
  const total = along[along.length - 1];
  return along.map((d) => 0.014 + (top - 0.014) * THREE.MathUtils.smoothstep(Math.min(d, total - d), 0, 0.25));
}

export function buildLegs(loaded: Loaded): BuiltLeg[] {
  const { patches, data } = loaded;
  const onGround = (lat: number, lon: number, lift: number) => dir(lat, lon).multiplyScalar(surfaceRadius(patches, lat, lon) + lift);
  return LEGS.map((leg) => {
    const a = STOPS[leg.from];
    const b = STOPS[leg.to];
    let pts: THREE.Vector3[];
    if (leg.road) {
      const route = data.routes.find((r) => r.from === leg.from && r.to === leg.to);
      const coords: [number, number][] = route?.coords?.length ? route.coords : [[a.lon, a.lat], [b.lon, b.lat]];
      // a cross-country road is mostly seen from high up: lift it clear of the terrain there
      const line = chaikin([[a.lon, a.lat], ...coords, [b.lon, b.lat]], 2);
      const lift = dir(a.lat, a.lon).angleTo(dir(b.lat, b.lon)) * R > 50 ? taperedLift(line, 0.35) : null;
      pts = line.map(([lon, lat], i) => onGround(lat, lon, lift ? lift[i] : 0.014));
    } else if (leg.via) {
      // a railway: smooth through the stations, then cut into short steps so it hugs the curve of the Earth
      const smooth = chaikin([[a.lon, a.lat], ...leg.via.map(([lat, lon]) => [lon, lat] as [number, number]), [b.lon, b.lat]], 4);
      const dense: [number, number][] = [];
      for (let i = 0; i < smooth.length - 1; i++) {
        const [x0, y0] = smooth[i];
        const [x1, y1] = smooth[i + 1];
        const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.03));
        for (let k = 0; k < n; k++) dense.push([x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n]);
      }
      dense.push(smooth[smooth.length - 1]);
      const lift = taperedLift(dense, 0.35);
      pts = dense.map(([lon, lat], i) => onGround(lat, lon, lift[i]));
    } else {
      const base = surfaceRadius(patches, a.lat, a.lon) - R + 0.3;
      pts = arcPoints(a, b, leg.arc, base, 160, leg.bend);
    }
    const cum = cumulative(pts);
    const L = cum[cum.length - 1];
    const center = pts.reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(pts.length);
    const local = pts.map((p) => p.clone().sub(center));
    const dash: [number, number] | undefined =
      leg.mode === 'walk' ? [L / 140, L / 110] : leg.mode === 'train' ? [L / 70, L / 110] : leg.mode === 'flight' ? [L / 160, L / 90] : undefined;
    return { pts, cum, center, local, dash };
  });
}

function Routes({ loaded, c }: { loaded: Loaded; c: MotionValue<number> }) {
  const legs = useMemo(() => buildLegs(loaded), [loaded]);
  const refs = useRef<(Line2 | null)[]>([]);
  useFrame(() => {
    const v = c.get();
    legs.forEach((leg, i) => {
      const line = refs.current[i];
      if (!line) return;
      const t = legT(LEGS[i], v);
      line.visible = t > 0.001;
      const { index } = pointAt(leg.pts, leg.cum, t);
      (line.geometry as THREE.InstancedBufferGeometry).instanceCount = t >= 1 ? Infinity : Math.max(0, index - 1);
    });
  });
  return (
    <>
      {legs.map((leg, i) => (
        <group key={`ghost${i}`} position={leg.center}>
          <Line points={leg.local} color="#9fe9dc" lineWidth={1.25} transparent opacity={0.22} dashed dashSize={leg.cum[leg.cum.length - 1] / 160} gapSize={leg.cum[leg.cum.length - 1] / 120} depthWrite={false} renderOrder={6} />
        </group>
      ))}
      {legs.map((leg, i) => (
        <group key={`leg${i}`} position={leg.center}>
          <Line
            ref={(el) => {
              refs.current[i] = el as unknown as Line2 | null;
            }}
            points={leg.local}
            color={ROUTE}
            lineWidth={3.5}
            toneMapped={false}
            dashed={!!leg.dash}
            dashSize={leg.dash?.[0] ?? 1}
            gapSize={leg.dash?.[1] ?? 0}
            renderOrder={7}
          />
        </group>
      ))}
    </>
  );
}

/* ---------------------------- beacons ---------------------------- */

function Beacons({ patches }: { patches: Patch[] }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: beamVertex,
        fragmentShader: beamFragment,
        uniforms: { color: { value: ROUTE }, strength: { value: 0.45 } },
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    []
  );
  useEffect(() => () => mat.dispose(), [mat]);
  const geo = useMemo(() => new THREE.CylinderGeometry(1, 1, 1, 18, 1, true).translate(0, 0.5, 0), []);
  useEffect(() => () => geo.dispose(), [geo]);
  const stops = useMemo(
    () =>
      (Object.keys(STOPS) as StopId[]).map((id) => {
        const s = STOPS[id];
        const up = dir(s.lat, s.lon);
        return {
          id,
          position: up.clone().multiplyScalar(surfaceRadius(patches, s.lat, s.lon)),
          quaternion: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up),
        };
      }),
    [patches]
  );
  const group = useRef<THREE.Group>(null);
  useFrame(({ camera }) => {
    group.current?.children.forEach((child, i) => {
      // beams keep a constant on-screen size from village scale to the whole subcontinent
      const d = camera.position.distanceTo(stops[i].position);
      const near = 1 - THREE.MathUtils.smoothstep(camera.position.length() - R, 7000, 11000);
      child.visible = near > 0.01;
      child.scale.set(d * 0.0014, d * 0.06 * near, d * 0.0014);
    });
  });
  return (
    <group ref={group}>
      {stops.map((s) => (
        <mesh key={s.id} geometry={geo} material={mat} position={s.position} quaternion={s.quaternion} renderOrder={8} />
      ))}
    </group>
  );
}

/* ------------------------------ rig ------------------------------ */

const _t = new THREE.Vector3();
const _up = new THREE.Vector3();
const _north = new THREE.Vector3();
const _cam = new THREE.Vector3();
const _v = new THREE.Vector3();
const _p = new THREE.Vector3();

function Rig({ c, labels, patches, loaded }: { c: MotionValue<number>; labels: SceneProps['labels']; patches: Patch[]; loaded: Loaded | null }) {
  const card = useRef<HTMLElement | null>(null);
  const invalidate = useThree((s) => s.invalidate);
  const legs = useMemo(() => (loaded ? buildLegs(loaded) : null), [loaded]);
  const anchors = useMemo(() => {
    const m = new Map<string, THREE.Vector3>();
    (Object.keys(STOPS) as StopId[]).forEach((id) => {
      const s = STOPS[id];
      m.set(`stop:${id}`, dir(s.lat, s.lon).multiplyScalar(surfaceRadius(patches, s.lat, s.lon)));
    });
    AREAS.forEach((a) => m.set(`area:${a.id}`, dir(a.lat, a.lon).multiplyScalar(surfaceRadius(patches, a.lat, a.lon))));
    return m;
  }, [patches]);

  useEffect(() => {
    return c.on('change', invalidate);
  }, [c, invalidate]);
  useEffect(() => {
    const el = document.querySelector<HTMLElement>('[data-narrator-card]');
    if (!el) return;
    card.current = el;
    const ro = new ResizeObserver(() => invalidate());
    ro.observe(el);
    return () => ro.disconnect();
  }, [invalidate]);

  useFrame(({ camera, size, clock }) => {
    const cam = camera as THREE.PerspectiveCamera;
    const v0 = c.get();
    const phone = size.width < 1024;
    const view = viewAt(phone ? PHONE_VIEWS : VIEWS, v0);
    // Mid-trip the camera drifts toward the traveller, the way map stories follow the thing that
    // moves, because a railway or a highway bends away from the straight line the camera flies.
    // The pull is zero at both ends of the trip, so every chapter still lands on its own framing.
    const li = legs ? activeLeg(v0) : -1;
    const head = li >= 0 && legs ? pointAt(legs[li].pts, legs[li].cum, legT(LEGS[li], v0), _head).point : null;
    if (head && li >= 0) {
      const [r0, r1] = LEGS[li].range;
      const t = (v0 - r0) / (r1 - r0);
      // a trip that ends mid-chapter, like the train home from Prayagraj, happens while the camera
      // is still close to the last stop, so following it would drag a low camera over empty country
      if (t > 0 && t < 1 && Number.isInteger(r1)) {
        const pull = Math.sin(Math.PI * t) ** 2 * (phone ? 0.75 : 0.65);
        const hl = toLatLon(head);
        view.lat += (hl.lat - view.lat) * pull;
        view.lon += (hl.lon - view.lon) * pull;
      }
    }
    if (v0 < 1) {
      // the opening Earth turns slowly while the avatar talks; the sway eases out as the dive starts
      view.lon += (1 - THREE.MathUtils.smoothstep(v0, 0, 0.6)) * 28 * Math.sin(clock.elapsedTime * 0.09);
      invalidate();
    }

    // portrait phones see much less ground side to side: pull back on the close-ups
    if (size.width < 768) view.range *= 1 + 0.7 * (1 - THREE.MathUtils.smoothstep(view.range, 60, 400));
    const lat = (view.lat * Math.PI) / 180;
    const lon = (view.lon * Math.PI) / 180;
    dir(view.lat, view.lon, _up);
    _north.set(-Math.sin(lat) * Math.sin(lon), Math.cos(lat), -Math.sin(lat) * Math.cos(lon));
    _t.copy(_up).multiplyScalar(patches.length ? surfaceRadius(patches, view.lat, view.lon) : R);
    const tilt = (view.tilt * Math.PI) / 180;
    _cam.copy(_up).multiplyScalar(Math.cos(tilt)).addScaledVector(_north, -Math.sin(tilt)).multiplyScalar(view.range).add(_t);
    cam.position.copy(_cam);
    _v.copy(_t).sub(_cam).normalize();
    cam.up.copy(_north).addScaledVector(_v, -_north.dot(_v)).normalize();
    cam.lookAt(_t);

    const alt = Math.max(0.05, _cam.length() - R);
    cam.near = Math.max(0.02, Math.min(alt, view.range) * 0.02);
    cam.far = _cam.length() + R;
    // keep the subject clear of the story cards: right of them on desktop, above them on phones
    // phones: centre it in the strip left above the card, which grows with photos and tool tags
    let dy = 0;
    if (phone) {
      card.current ??= document.querySelector<HTMLElement>('[data-narrator-card]');
      const top = card.current?.getBoundingClientRect().top ?? size.height * 0.52;
      dy = size.height / 2 - (HEADER + Math.max(HEADER + 120, top - 12)) / 2;
    }
    cam.setViewOffset(size.width, size.height, phone ? 0 : -size.width * 0.16, dy, size.width, size.height);
    cam.updateProjectionMatrix();

    const map = labels.current;
    if (!map) return;
    const range = view.range;
    const place = (key: string, world: THREE.Vector3 | undefined, show: boolean) => {
      const el = map.get(key);
      if (!el) return;
      if (!world || !show || range > 9000) {
        el.style.visibility = 'hidden';
        return;
      }
      // hidden behind the horizon
      if (_p.copy(cam.position).sub(world).dot(world) < 0) {
        el.style.visibility = 'hidden';
        return;
      }
      _p.copy(world).project(cam);
      if (_p.z > 1 || Math.abs(_p.x) > 1.1 || Math.abs(_p.y) > 1.1) {
        el.style.visibility = 'hidden';
        return;
      }
      const x = (_p.x * 0.5 + 0.5) * size.width;
      const y = (-_p.y * 0.5 + 0.5) * size.height;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      el.style.visibility = 'visible';
    };

    (Object.keys(STOPS) as StopId[]).forEach((id) => {
      const local = id === 'vindhya' || id === 'trinity';
      place(`stop:${id}`, anchors.get(`stop:${id}`), local ? range < 45 : true);
    });
    AREAS.forEach((a) => place(`area:${a.id}`, anchors.get(`area:${a.id}`), range < 70));

    if (legs) {
      const v = v0;
      place('traveller', head ?? undefined, li >= 0);
      const odo = map.get('odometer');
      if (odo && li >= 0) {
        const leg = LEGS[li];
        const text = formatKm(leg.km * legT(leg, v));
        if (odo.textContent !== text) odo.textContent = text;
      }
    }
  });

  return null;
}
