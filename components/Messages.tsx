"use client";

import { useEffect } from "react";
import { toast, Toaster } from "sonner";

/** Short messages at the top. A tap or a push sends them away, nobody has to wait. */
export function Messages() {
  useEffect(() => {
    const dismiss = ({ target }: MouseEvent) => {
      if (!(target instanceof Element) || target.closest("button")) return;
      if (target.closest("[data-sonner-toast]")) toast.dismiss();
    };
    document.addEventListener("click", dismiss);
    return () => document.removeEventListener("click", dismiss);
  }, []);
  return (
    <Toaster
      position="top-center"
      // One at a time: a pile hides the globe and nobody reads it.
      visibleToasts={1}
      offset={24}
      mobileOffset={{ top: "calc(var(--safe-top) + 12px)" }}
      swipeDirections={["top", "left", "right"]}
      toastOptions={{
        classNames: {
          title: "board !text-[23px] !leading-[0.95] !font-black",
          description: "!mt-1 !text-[14px] !leading-snug !text-sub",
          content: "min-w-0 flex-1 !gap-0",
          actionButton:
            "!h-10 !rounded-[12px] !bg-ink !px-4 !text-[16px] !font-bold !text-page",
        },
        className:
          "!gap-3 !rounded-[20px] !border-0 !bg-panel !px-3.5 !pt-3.5 !pb-5 !text-ink !shadow-float !font-sans",
      }}
    />
  );
}
