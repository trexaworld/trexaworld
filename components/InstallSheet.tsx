"use client";

import { memo, useState, type ReactNode } from "react";
import { EllipsisVertical, Share, SquarePlus } from "lucide-react";

import { useT } from "@/components/LanguageProvider";
import { BrandLogo } from "@/components/BrandLogo";
import { Sheet, SheetBody } from "@/components/Sheet";
import { BRAND_NAME } from "@/lib/brand";
import { cn } from "@/lib/utils";

const ICON = "inline h-[19px] w-[19px] align-[-3px] text-accent-text";

const STEPS: Record<"iphone" | "android", Array<{ text: string; icon?: ReactNode }>> = {
  iphone: [
    { text: "Open this page in Safari, not inside the X app." },
    {
      text: "Tap Share {icon}. On newer iPhones it is behind the ••• button.",
      icon: <Share className={ICON} strokeWidth={2.2} />,
    },
    {
      text: "Choose Add to Home Screen {icon}. You may need to scroll down.",
      icon: <SquarePlus className={ICON} strokeWidth={2.2} />,
    },
    { text: "Tap Add. It opens full screen, like an app." },
  ],
  android: [
    { text: "Open this page in Chrome, not inside the X app." },
    {
      text: "Tap the menu {icon} at the top right.",
      icon: <EllipsisVertical className={ICON} strokeWidth={2.2} />,
    },
    { text: "Choose Add to Home screen, then Install." },
  ],
};

function InstallSheetComponent({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const t = useT();
  const [device, setDevice] = useState<"iphone" | "android">(() =>
    /android/i.test(navigator.userAgent) ? "android" : "iphone",
  );

  return (
    <Sheet
      open={open}
      onClose={onClose}
      label={t("Add to Home Screen")}
      header={
        <div className="flex items-center gap-3.5">
          <BrandLogo size={60} className="rounded-[15px]" />
          <div className="min-w-0">
            <h2 className="text-[24px] leading-tight font-bold tracking-[-0.022em] text-ink">
              {t("Get {name}", { name: BRAND_NAME })}
            </h2>
            <p className="text-[15px] text-sub">{t("No App Store needed")}</p>
          </div>
        </div>
      }
    >
      <SheetBody>
        <div className="mb-4 grid grid-cols-2 rounded-full bg-fill p-1">
          {(["iphone", "android"] as const).map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={device === id}
              onClick={() => setDevice(id)}
              className={cn(
                "press h-10 rounded-full text-[15px] font-semibold",
                device === id ? "bg-cell text-ink shadow-sm" : "text-sub",
              )}
            >
              {id === "iphone" ? "iPhone" : "Android"}
            </button>
          ))}
        </div>
        <ol className="group-list">
          {STEPS[device].map((step, index) => (
            <li key={`${device}${index}`} className="row !cursor-default">
              <span className="w-[30px] shrink-0 text-center text-[20px] font-bold text-accent-text tabular-nums">
                {index + 1}
              </span>
              <span className="min-w-0 flex-1 py-1 text-[17px] leading-snug text-ink">
                {t.rich(step.text, { icon: step.icon })}
              </span>
            </li>
          ))}
        </ol>
      </SheetBody>
      <div className="shrink-0 px-4 pt-1 pb-4">
        <button
          type="button"
          onClick={onClose}
          className="press min-h-[52px] w-full rounded-full bg-accent text-[17px] font-semibold text-white hover:bg-accent-hover"
        >
          {t("Got it")}
        </button>
      </div>
    </Sheet>
  );
}

export const InstallSheet = memo(InstallSheetComponent);
export default InstallSheet;
