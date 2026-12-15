import { BrandLogo, BrandWordmark } from "@/components/BrandLogo";

/**
 * Matches IntroSplash pixel-for-pixel so Next.js Suspense streaming swap
 * produces zero layout shift, zero skeleton flicker, and zero brightness flash.
 */
export default function Loading() {
  return (
    <div
      role="presentation"
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-[#DCE6F2] select-none dark:bg-[#070B12]"
    >
      <div className="flex max-h-[60vh] max-w-[85vw] flex-col items-center justify-center px-6 text-center">
        <div className="flex items-center justify-center p-4">
          <BrandLogo
            size={80}
            className="h-16 w-16 max-h-[30vh] max-w-[60vw] text-[#1D1D1F] sm:h-20 sm:w-20 dark:text-[#F5F5F7]"
          />
        </div>

        <h1 className="mt-2 text-2xl sm:text-[26px]">
          <BrandWordmark />
        </h1>
      </div>
    </div>
  );
}
