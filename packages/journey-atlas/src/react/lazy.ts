import {
  type ComponentType,
  type ReactNode,
  Suspense,
  createElement,
  lazy,
  useEffect,
  useState,
} from "react";

/**
 * Client-only lazy component, framework-free. Renders `fallback` (default `null`) on the server
 * and until after mount; only then is `load` invoked (via `React.lazy` inside `Suspense`).
 */
export function lazyClient<P extends object>(
  load: () => Promise<{ default: ComponentType<P> }>,
  fallback: ReactNode = null,
): ComponentType<P> {
  let Lazy: ComponentType<P> | undefined;
  function ClientOnly(props: P) {
    const [mounted, setMounted] = useState(false);
    useEffect(() => setMounted(true), []);
    if (!mounted) return fallback;
    Lazy ??= lazy(load);
    return createElement(Suspense, { fallback }, createElement(Lazy, props));
  }
  return ClientOnly;
}
