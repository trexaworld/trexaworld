"use client";

import { ArrowRight, ChevronRight, Crosshair, Send, Share, Zap } from "lucide-react";
import { toast } from "sonner";

import { BrandLogo } from "@/components/BrandLogo";
import { useT } from "@/components/LanguageProvider";
import { Sheet, SheetBody, SheetTitle } from "@/components/Sheet";
import { XLogo } from "@/components/XLogo";
import { BOOST_MINUTES, BOOSTS_PER_DAY, GUEST_ATTACKS } from "@/lib/boost";
import { COIN_TICKER, X_HANDLE } from "@/lib/brand";
import { HOLDER_COOLDOWN_SECONDS, HOLDER_MIN_USD } from "@/lib/holder";
import { shareUrl } from "@/lib/invite";
import { postOnX } from "@/lib/share";
import { COOLDOWN_SECONDS } from "@/lib/complaints";

const STEPS = [
  { icon: Send, text: "Send your link to somebody who has never played." },
  { icon: Crosshair, text: "They attack {hits} times. It takes about {hits} minutes." },
  {
    icon: Zap,
    text: "You attack every {seconds} seconds for {minutes} minutes. A message tells you when it starts.",
  },
] as const;

const BUTTON =
  "press flex min-h-[52px] min-w-0 flex-1 items-center justify-center gap-2 rounded-[18px] px-4 text-[17px] font-semibold";

interface InviteProps {
  nickname: string | null;
  /** The page the link opens, with their flag on its picture. */
  path: string;
  onPickNickname: () => void;
}

/** The whole deal in three lines, and the two ways to send the link. */
function InviteSteps({ nickname, path, onPickNickname }: InviteProps) {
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
        {STEPS.map(({ icon: Icon, text: step }) => (
          <li key={step} className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] bg-fill-strong text-ink">
              <Icon aria-hidden="true" className="h-5 w-5" strokeWidth={2.4} />
            </span>
            <span className="text-[16px] leading-snug text-pretty text-ink">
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
              onClick={() => void send()}
              className={`${BUTTON} attack-button text-white`}
            >
              <Share className="h-[18px] w-[18px] shrink-0" strokeWidth={2.4} />
              {t("Send link")}
            </button>
            <button
              type="button"
              onClick={() => postOnX(`${text} @${X_HANDLE}`, path)}
              className={`${BUTTON} max-w-[40%] bg-ink text-panel`}
            >
              <XLogo className="h-[18px] w-[18px] shrink-0" />
              {t("Post")}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={onPickNickname}
            className={`${BUTTON} attack-button text-white`}
          >
            {t("Pick a nickname first")}
          </button>
        )}
      </div>
      <p className="mt-3 text-center text-[13px] text-pretty text-sub">
        {t("Up to {times} times a day. They need their own internet connection.", {
          times: BOOSTS_PER_DAY,
        })}
      </p>
    </>
  );
}

/** What it is worth, without a word: the wait, before and after. */
function Speed() {
  return (
    <div
      aria-hidden="true"
      dir="ltr"
      className="flex h-[84px] items-center justify-center gap-4 rounded-[18px] bg-cell"
    >
      <span className="board text-[48px] leading-none text-sub line-through decoration-[4px]">
        {COOLDOWN_SECONDS}<span className="normal-case">s</span>
      </span>
      <ArrowRight className="h-7 w-7 text-sub" strokeWidth={3} />
      <span className="flex items-center gap-1.5 board text-[60px] leading-none text-ink">
        <Zap className="h-9 w-9 fill-current text-gold" strokeWidth={2} />
        <span>
          {HOLDER_COOLDOWN_SECONDS}
          <span className="normal-case">s</span>
        </span>
      </span>
    </div>
  );
}

/** Everything that makes somebody faster, in one place. */
export function InviteSheet({
  open,
  onClose,
  onHolderClick,
  ...invite
}: InviteProps & { open: boolean; onClose: () => void; onHolderClick: () => void }) {
  const t = useT();
  return (
    <Sheet
      open={open}
      onClose={onClose}
      label={t("Attack twice as fast")}
      header={
        <SheetTitle
          title={t("Attack twice as fast")}
          subtitle={t("Every {seconds} seconds instead of 60", {
            seconds: HOLDER_COOLDOWN_SECONDS,
          })}
        />
      }
    >
      <SheetBody className="pt-2 pb-5">
        <Speed />
        <section className="mt-2.5 rounded-[18px] bg-cell p-4">
          <h3 className="mb-3 board text-[27px] leading-none text-ink">{t("Invite a friend")}</h3>
          <InviteSteps {...invite} />
        </section>
        <button
          type="button"
          onClick={onHolderClick}
          className="press mt-2.5 flex min-h-[64px] w-full items-center gap-3 rounded-[18px] bg-cell px-4 py-2.5 text-start"
        >
          <BrandLogo size={40} className="shrink-0 rounded-full" />
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] leading-snug font-semibold text-ink">
              {t("Holders attack faster")}
            </span>
            <span className="block text-[13px] leading-snug text-sub">
              {t("Hold ${usd} of {coin} and attack every {seconds} seconds", {
                usd: HOLDER_MIN_USD,
                coin: COIN_TICKER,
                seconds: HOLDER_COOLDOWN_SECONDS,
              })}
            </span>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-sub" strokeWidth={2.6} />
        </button>
      </SheetBody>
    </Sheet>
  );
}
export default InviteSheet;
