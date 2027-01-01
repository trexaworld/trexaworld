"use client";

import { useEffect, useRef } from "react";

const SMALLEST = 0.4;

/**
 * One line that gets smaller rather than cut off: phones set to large letters
 * make everything wider than any fixed size allows for.
 */
export function FitLine({ children }: { children: string }) {
  const ref = useRef<HTMLSpanElement | null>(null);
  useEffect(() => {
    const line = ref.current;
    const box = line?.parentElement;
    if (!line || !box) return;
    let scale = 1;
    const observer = new ResizeObserver(() => {
      const whole = line.getBoundingClientRect().width / scale;
      const room = box.clientWidth;
      if (!whole || !room) return;
      const next = Math.max(SMALLEST, Math.min(1, (room - 1) / whole));
      // Letters do not shrink evenly, so a hair of difference is no reason.
      if (Math.abs(next - scale) < 0.01) return;
      scale = next;
      line.style.fontSize = scale === 1 ? "" : `${scale}em`;
    });
    observer.observe(line);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);
  return (
    <span ref={ref} className="inline-block">
      {children}
    </span>
  );
}
