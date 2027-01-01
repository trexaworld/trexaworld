import { useEffect } from "react";
import { toast } from "sonner";

import { useT } from "@/components/LanguageProvider";

/** Most panels are there at once; only a slow one needs a word. */
const PATIENCE_MS = 700;
const TOAST_ID = "panel";

/** In place of a panel somebody opened before it has arrived. */
export function PanelOnItsWay() {
  const t = useT();
  useEffect(() => {
    const timer = window.setTimeout(
      () => toast.loading(t("Loading the war"), { id: TOAST_ID, duration: Infinity }),
      PATIENCE_MS,
    );
    return () => {
      window.clearTimeout(timer);
      toast.dismiss(TOAST_ID);
    };
  }, [t]);
  return null;
}
