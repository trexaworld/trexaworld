import { cn } from "@/lib/utils";

export function SkeletonBlock({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "animate-pulse rounded-2xl bg-black/[0.06] dark:bg-white/[0.08]",
        className,
      )}
    />
  );
}

export function TopHudSkeleton() {
  return (
    <div className="pointer-events-none fixed top-3 right-3 left-3 z-30 flex justify-center sm:top-4 sm:right-5 sm:left-5">
      <div className="flex w-full max-w-6xl items-center justify-between gap-4 rounded-3xl border border-black/5 bg-white/[0.96] px-4 py-2.5 shadow-sm dark:border-white/[0.1] dark:bg-[#16181D]/[0.96]">
        <div className="flex items-center gap-2.5">
          <SkeletonBlock className="h-9 w-9 rounded-2xl" />
          <div className="space-y-1.5">
            <SkeletonBlock className="h-3.5 w-28 rounded-full" />
            <SkeletonBlock className="hidden h-2.5 w-36 rounded-full lg:block" />
          </div>
        </div>
        <SkeletonBlock className="hidden h-9 w-72 rounded-2xl sm:block" />
        <SkeletonBlock className="h-9 w-32 rounded-full" />
      </div>
    </div>
  );
}

export function FloatingDockSkeleton() {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-30 flex justify-center px-3">
      <div className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white/[0.96] p-2 shadow-xl dark:border-white/[0.12] dark:bg-[#16181D]/[0.96]">
        <SkeletonBlock className="h-8 w-24 rounded-full" />
        <SkeletonBlock className="h-8 w-28 rounded-full" />
        <SkeletonBlock className="h-8 w-24 rounded-full" />
      </div>
    </div>
  );
}
