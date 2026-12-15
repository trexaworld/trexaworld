import type { SVGProps } from "react";
import { clsx } from "clsx";

export interface BrandLogoProps extends SVGProps<SVGSVGElement> {
  /** Pixel size for both width and height (defaults to 24). */
  size?: number;
}

/**
 * Minimalist geometric bold uppercase "T" brand mark for trexaworld.
 */
export function BrandLogo({
  size = 24,
  className,
  ...props
}: BrandLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 32 32"
      preserveAspectRatio="xMidYMid meet"
      fill="currentColor"
      shapeRendering="geometricPrecision"
      aria-hidden={props["aria-label"] ? undefined : true}
      className={clsx(
        "shrink-0 object-contain text-[#1D1D1F] dark:text-[#F5F5F7]",
        className,
      )}
      {...props}
    >
      <rect x="5" y="5.5" width="22" height="5.5" rx="1.6" />
      <rect x="13" y="9" width="6" height="17.5" rx="1.6" />
    </svg>
  );
}

export function BrandWordmark({ className }: { className?: string }) {
  return (
    <span className={clsx("font-semibold tracking-[-0.02em] lowercase", className)}>
      <span className="text-[#1D1D1F] dark:text-[#F5F5F7]">trexa</span>
      <span className="text-[#FF9500] dark:text-[#FF9F0A]">world</span>
    </span>
  );
}

export default BrandLogo;
