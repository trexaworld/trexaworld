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
      offset={24}
      mobileOffset={{ top: "calc(var(--safe-top) + 12px)" }}
      swipeDirections={["top", "left", "right"]}
      toastOptions={{
        classNames: {
          description: "!text-sub",
          actionButton:
            "!h-10 !rounded-[12px] !bg-accent !px-4 !text-[16px] !font-bold !text-white",
        },
        className:
          "!rounded-[18px] !border-0 !bg-panel !pb-5 !text-ink !shadow-float !font-sans",
      }}
    />
  );
}
