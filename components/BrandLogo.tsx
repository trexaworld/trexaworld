import type { SVGProps } from "react";

import { MASCOT_PETALS } from "@/lib/mascot";
import { cn } from "@/lib/utils";

export interface BrandLogoProps extends SVGProps<SVGSVGElement> {
  size?: number;
}

/** The tired splat: mismatched eyes, open mouth, a bit of drool. */
export function BrandLogo({ size = 24, className, ...props }: BrandLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 100 100"
      aria-hidden="true"
      className={cn("shrink-0", className)}
      {...props}
    >
      <rect width="100" height="100" rx="26" fill="#D9431F" />
      <g fill="#FFFDFA">
        <circle cx="50" cy="50" r="19" />
        {MASCOT_PETALS.map(([angle, length, width]) => (
          <rect
            key={angle}
            x={50 - width / 2}
            y={50 - length}
            width={width}
            height={length}
            rx={width / 2}
            transform={`rotate(${angle} 50 50)`}
          />
        ))}
      </g>
      <g fill="#211813">
        <circle cx="42" cy="47" r="4.2" />
        <circle cx="59" cy="44.5" r="2.9" />
        <ellipse cx="51" cy="57" rx="6.4" ry="4.4" transform="rotate(-8 51 57)" />
      </g>
      <path
        d="M52 58.5h5v9.5a2.5 2.5 0 0 1-5 0z"
        fill="#7CC7BC"
      />
    </svg>
  );
}

export default BrandLogo;
