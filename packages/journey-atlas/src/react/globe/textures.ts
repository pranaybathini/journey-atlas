import { useThree } from "@react-three/fiber";
import { useEffect, useState } from "react";
import * as THREE from "three";

/** Textures load in order, so the globe shows first and the close-ups follow. */
export function useTextures(
  urls: readonly string[],
  onFirst?: () => void,
): Record<string, THREE.Texture> {
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const [tex, setTex] = useState<Record<string, THREE.Texture>>({});
  const key = JSON.stringify(urls);
  useEffect(() => {
    const list = JSON.parse(key) as string[];
    let live = true;
    const loader = new THREE.TextureLoader();
    const made: THREE.Texture[] = [];
    (async () => {
      for (const url of list) {
        try {
          const t = await loader.loadAsync(url);
          if (!live) {
            t.dispose();
            return;
          }
          t.colorSpace = THREE.SRGBColorSpace;
          t.anisotropy = gl.capabilities.getMaxAnisotropy();
          made.push(t);
          setTex((prev) => ({ ...prev, [url]: t }));
          invalidate();
          if (made.length === 1) onFirst?.();
        } catch {
          // a texture that fails to load leaves its patch off the globe
        }
      }
    })();
    return () => {
      live = false;
      for (const t of made) t.dispose();
    };
  }, [key, gl, invalidate, onFirst]);
  return tex;
}
