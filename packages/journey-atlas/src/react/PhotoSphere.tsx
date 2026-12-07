import { OrbitControls } from "@react-three/drei";
import { Canvas, useLoader, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useRef } from "react";
import * as THREE from "three";

function Sphere({ url }: { url: string }) {
  const map = useLoader(THREE.TextureLoader, url);
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = gl.capabilities.getMaxAnisotropy();
    map.needsUpdate = true;
  }, [map, gl]);
  return (
    // scale x by -1 so the image reads the right way round from inside
    <mesh scale={[-1, 1, 1]}>
      <sphereGeometry args={[50, 96, 48]} />
      <meshBasicMaterial map={map} side={THREE.BackSide} toneMapped={false} />
    </mesh>
  );
}

/** Field-of-view zoom on wheel and pinch; OrbitControls' own zoom would just move the camera. */
function FovZoom() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const el = useThree((s) => s.gl.domElement);
  const invalidate = useThree((s) => s.invalidate);
  const pinch = useRef<number | null>(null);
  useEffect(() => {
    const set = (fov: number) => {
      camera.fov = THREE.MathUtils.clamp(fov, 35, 95);
      camera.updateProjectionMatrix();
      invalidate();
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      set(camera.fov + e.deltaY * 0.04);
    };
    const move = (e: TouchEvent) => {
      const a = e.touches[0];
      const b = e.touches[1];
      if (e.touches.length !== 2 || !a || !b) {
        pinch.current = null;
        return;
      }
      const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (pinch.current !== null) set(camera.fov * (pinch.current / d));
      pinch.current = d;
    };
    const end = () => {
      pinch.current = null;
    };
    el.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("touchmove", move, { passive: true });
    el.addEventListener("touchend", end);
    return () => {
      el.removeEventListener("wheel", wheel);
      el.removeEventListener("touchmove", move);
      el.removeEventListener("touchend", end);
    };
  }, [camera, el, invalidate]);
  return null;
}

/**
 * A 360° photo, Google Photo Sphere style: the equirectangular image is drawn on the inside of a
 * sphere around the camera, and dragging turns the view. It drifts slowly until touched (never
 * under reduced motion). Scroll or pinch zooms by narrowing the field of view.
 */
export function PhotoSphere({ url, reduce }: { url: string; reduce: boolean }) {
  return (
    <Canvas
      flat
      frameloop={reduce ? "demand" : "always"}
      dpr={[1, 2]}
      camera={{ fov: 75, position: [0, 0, 0.01], near: 0.1, far: 200 }}
      className="!absolute inset-0 cursor-grab touch-none active:cursor-grabbing"
    >
      <Suspense fallback={null}>
        <Sphere url={url} />
      </Suspense>
      <OrbitControls
        makeDefault
        enableZoom={false}
        enablePan={false}
        rotateSpeed={-0.35}
        enableDamping
        dampingFactor={0.08}
        autoRotate={!reduce}
        autoRotateSpeed={-0.25}
        minPolarAngle={Math.PI * 0.18}
        maxPolarAngle={Math.PI * 0.82}
        onStart={(e) => {
          // the first drag stops the drift for good
          const controls = e?.target as unknown as { autoRotate: boolean } | undefined;
          if (controls) controls.autoRotate = false;
        }}
      />
      <FovZoom />
    </Canvas>
  );
}

export default PhotoSphere;
