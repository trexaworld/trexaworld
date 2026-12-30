"use client";

import { Share } from "lucide-react";
import { toast } from "sonner";

import { useT } from "@/components/LanguageProvider";
import { Sheet, SheetBody, SheetTitle } from "@/components/Sheet";
import { XLogo } from "@/components/XLogo";
import { BOOST_MINUTES, BOOSTS_PER_DAY, GUEST_ATTACKS } from "@/lib/boost";
import { X_HANDLE } from "@/lib/brand";
import { HOLDER_COOLDOWN_SECONDS } from "@/lib/holder";
import { shareUrl } from "@/lib/invite";
import { postOnX } from "@/lib/share";

const STEPS = [
  { text: "Share your link" },
  { text: "A new player comes and attacks {hits} times" },
  { text: "You attack every {seconds} seconds for {minutes} minutes" },
] as const;

const BUTTON =
  "press flex min-h-[52px] min-w-0 flex-1 items-center justify-center gap-2 rounded-full px-4 text-[17px] font-semibold";

interface InviteProps {
  nickname: string | null;
  /** The page the link opens, with their flag on its picture. */
  path: string;
  onPickNickname: () => void;
}

/** The whole deal in three lines, and the two ways to send the link. */
export function InviteSteps({ nickname, path, onPickNickname }: InviteProps) {
  const t = useT();
  const text = t("One tap to attack, a new winner every hour.");
  const send = async () => {
    const url = shareUrl(path);
    try {
      if (navigator.share) {
        await navigator.share({ text, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast.success(t("Copied"));
    } catch (error) {
      // Closing the phone's own share menu is not a mistake.
      if ((error as Error).name !== "AbortError") toast(url, { duration: 12_000 });
    }
  };
  return (
    <>
      <ol className="flex flex-col gap-3">
        {STEPS.map(({ text: step }, index) => (
          <li key={step} className="flex items-center gap-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-[14px] font-bold text-white tabular-nums">
              {index + 1}
            </span>
            <span className="text-[17px] leading-snug text-pretty text-ink">
              {t(step, {
                hits: GUEST_ATTACKS,
                seconds: HOLDER_COOLDOWN_SECONDS,
                minutes: BOOST_MINUTES,
              })}
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-4 flex gap-2">
        {nickname ? (
          <>
            <button
              type="button"
              onClick={() => postOnX(`${text} @${X_HANDLE}`, path)}
              className={`${BUTTON} bg-ink text-panel`}
            >
              <XLogo className="h-[18px] w-[18px] shrink-0" />
              {t("Post")}
            </button>
            <button
              type="button"
              onClick={() => void send()}
              className={`${BUTTON} bg-fill text-ink hover:bg-fill-strong`}
            >
              <Share className="h-[18px] w-[18px] shrink-0" strokeWidth={2.4} />
              {t("Send link")}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={onPickNickname}
            className={`${BUTTON} bg-accent text-white hover:bg-accent-hover`}
          >
            {t("Pick a nickname first")}
          </button>
        )}
      </div>
      <p className="mt-3 text-center text-[13px] text-pretty text-sub">
        {t("Up to {times} times a day. They must be new and on another connection.", {
          times: BOOSTS_PER_DAY,
        })}
      </p>
    </>
  );
}

export function InviteSheet({
  open,
  onClose,
  ...invite
}: InviteProps & { open: boolean; onClose: () => void }) {
  const t = useT();
  return (
    <Sheet
      open={open}
      onClose={onClose}
      label={t("Attack twice as fast")}
      header={
        <SheetTitle
          title={t("Attack twice as fast")}
          subtitle={t("One tap to attack, a new winner every hour.")}
        />
      }
    >
      <SheetBody className="pt-2 pb-5">
        <InviteSteps {...invite} />
      </SheetBody>
    </Sheet>
  );
}
export default InviteSheet;
