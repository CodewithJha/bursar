import { useEffect, useMemo, useState, type RefObject } from 'react';
import { TOKENS, type Token } from './parts';

const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';

/** Read once: the scenes only decide whether to animate when they mount. */
export function useReducedMotion(): boolean {
  const [reduced] = useState(() => window.matchMedia(REDUCED_QUERY).matches);
  return reduced;
}

/** True from the first frame after mount, so heavy chunks never delay first paint. */
export function useAfterPaint(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let timer = 0;
    const frame = requestAnimationFrame(() => {
      timer = window.setTimeout(() => {
        setReady(true);
      });
    });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, []);
  return ready;
}

/** Element width in px, kept current; `fallback` where ResizeObserver is missing. */
export function useWidth(ref: RefObject<HTMLElement | null>, fallback: number): number {
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry && entry.contentRect.width > 0) setWidth(entry.contentRect.width);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [ref]);
  return width;
}

const SCHEME_ATTRIBUTE = 'data-scheme';

/** Current token colours as CSS strings; refreshes when the light or dark scheme switches. */
export function useTokens(): Record<Token, string> {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const observer = new MutationObserver(() => {
      setVersion((current) => current + 1);
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: [SCHEME_ATTRIBUTE],
    });
    return () => {
      observer.disconnect();
    };
  }, []);
  return useMemo(() => {
    const style = getComputedStyle(document.documentElement);
    return Object.fromEntries(
      TOKENS.map((token) => [token, style.getPropertyValue(`--${token}`).trim()]),
    ) as Record<Token, string>;
  }, [version]);
}
