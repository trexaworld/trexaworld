"use client";

import { memo, useEffect, useState, useSyncExternalStore } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { useT } from "@/components/LanguageProvider";
import { Sheet, SheetBody, SheetTitle } from "@/components/Sheet";
import {
  callHolder,
  PRIMARY,
  SECONDARY,
  useWallets,
  WalletButtons,
} from "@/components/WalletButtons";
import { COIN_BUY_URL, COIN_TICKER } from "@/lib/brand";
import {
  HOLDER_COOLDOWN_SECONDS,
  HOLDER_MIN_USD,
  type Holding,
  type Ticket,
} from "@/lib/holder";
import { pathIn } from "@/lib/languages/list";
import { formatCompactNumber } from "@/lib/utils";
import { lastUsedFirst, rememberWallet, WALLET_APPS } from "@/lib/wallets";

/** A ticket lasts 15 minutes, so there is always a good one on screen. */
const NEW_TICKET_MS = 10 * 60_000;
const LOOK_EVERY_MS = 5_000;

const noChange = () => () => undefined;
const isTouch = () => window.matchMedia("(pointer: coarse)").matches;

const dollars = (usd: number) =>
  `$${usd >= 1_000 ? formatCompactNumber(usd) : usd.toFixed(2)}`;

/** Holding the coin makes the next attack come sooner. One signature proves it. */
function HolderSheetComponent({
  open,
  onClose,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  onChange: (isHolder: boolean) => void;
}) {
  const t = useT();
  /** Undefined until the server has answered. */
  const [holding, setHolding] = useState<Holding | null | undefined>();
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  /** They went on in a wallet app, so the answer arrives behind our back. */
  const [isElsewhere, setIsElsewhere] = useState(false);
  const wallets = useWallets();
  const isPhone = useSyncExternalStore(noChange, isTouch, () => false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void callHolder<{ holding: Holding | null }>("GET").then((answer) => {
      if (cancelled) return;
      if (answer.error !== undefined) {
        setHolding(null);
        setError(answer.error);
        return;
      }
      setError(null);
      setHolding(answer.holding);
      onChange(answer.holding?.isHolder ?? false);
    });
    return () => {
      cancelled = true;
    };
  }, [onChange, open]);

  const needsTicket = open && holding === null;
  useEffect(() => {
    if (!needsTicket) return;
    let cancelled = false;
    const renew = async () => {
      const answer = await callHolder<Ticket>("POST", {});
      if (cancelled) return;
      if (answer.error === undefined) setTicket(answer);
      else setError(answer.error);
    };
    void renew();
    const timer = window.setInterval(renew, NEW_TICKET_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [needsTicket]);

  const isWaiting = needsTicket && isElsewhere;
  useEffect(() => {
    if (!isWaiting) return;
    let cancelled = false;
    const look = async () => {
      if (document.visibilityState !== "visible") return;
      const answer = await callHolder<{ holding: Holding | null }>("GET");
      if (cancelled || answer.error !== undefined || !answer.holding) return;
      setHolding(answer.holding);
      setIsElsewhere(false);
      onChange(answer.holding.isHolder);
    };
    const timer = window.setInterval(look, LOOK_EVERY_MS);
    document.addEventListener("visibilitychange", look);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", look);
    };
  }, [isWaiting, onChange]);

  const handleLinked = (next: Holding) => {
    setHolding(next);
    onChange(next.isHolder);
    if (next.isHolder) {
      toast(
        t("Done. You attack every {seconds} seconds.", { seconds: HOLDER_COOLDOWN_SECONDS }),
      );
    }
  };

  const link = ticket && `${window.location.origin}${pathIn(t.language, "/verify")}?t=${ticket.ticket}`;
  const handleCopy = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setIsElsewhere(true);
      toast(t("Copied. Open it in the browser inside your wallet app."));
    } catch {
      toast.error(t("Couldn't copy the link."));
    }
  };

  const handleUnlink = async () => {
    setIsBusy(true);
    const answer = await callHolder<{ holding: null }>("DELETE");
    setIsBusy(false);
    if (answer.error !== undefined) {
      toast.error(answer.error);
      return;
    }
    setHolding(null);
    onChange(false);
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      label={t("Holders attack faster")}
      header={
        <SheetTitle
          title={t("Holders attack faster")}
          subtitle={t("Every {seconds} seconds instead of 60", { seconds: HOLDER_COOLDOWN_SECONDS })}
        />
      }
    >
      <SheetBody className="space-y-2.5 pt-1 pb-6">
        {holding === undefined ? (
          <div className="flex h-32 items-center justify-center text-sub">
            <Loader2 className="h-6 w-6 animate-spin" aria-label={t("Loading")} />
          </div>
        ) : holding ? (
          <>
            <div className="rounded-[24px] bg-cell p-4">
              <p className="text-[13px] text-sub">Wallet {holding.wallet}</p>
              <p className="mt-0.5 text-[28px] leading-tight font-bold tracking-[-0.022em] text-ink tabular-nums">
                {dollars(holding.usd)}
              </p>
              <p
                className={`mt-1 text-[15px] leading-snug ${holding.isHolder ? "text-up" : "text-accent-text"}`}
              >
                {holding.isHolder
                  ? t("You attack every {seconds} seconds.", { seconds: HOLDER_COOLDOWN_SECONDS })
                  : t("{coins} more coins to reach ${usd}. Until then you wait 60 seconds.", {
                      coins: holding.missingTokens,
                      usd: HOLDER_MIN_USD,
                    })}
              </p>
            </div>
            <p className="px-4 text-[13px] text-pretty text-sub">
              {t("Checked again as you play, always at the current price. Others see the logo by your name, never your wallet.")}
            </p>
            {holding.isHolder ? null : (
              <a
                href={COIN_BUY_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={PRIMARY}
              >
                {t("See {coin}", { coin: COIN_TICKER })}
              </a>
            )}
            <button
              type="button"
              disabled={isBusy}
              onClick={handleUnlink}
              className={SECONDARY}
            >
              {t("Remove this wallet")}
            </button>
          </>
        ) : (
          <>
            <p className="px-4 pb-1 text-[15px] leading-snug text-pretty text-ink">
              {t("Hold ${usd} of {coin} and your wait drops to {seconds} seconds. One free signature proves the wallet is yours. It moves nothing and gives no access.", {
                usd: HOLDER_MIN_USD,
                coin: COIN_TICKER,
                seconds: HOLDER_COOLDOWN_SECONDS,
              })}
            </p>
            {error ? (
              <p role="alert" className="px-5 text-[13px] text-accent-text">
                {t(error)}
              </p>
            ) : null}
            {wallets.length > 0 ? (
              <WalletButtons
                wallets={wallets}
                ticket={ticket}
                onLinked={handleLinked}
              />
            ) : (
              <>
                {isPhone && link ? (
                  lastUsedFirst(WALLET_APPS).map(({ name, linkTo }) => (
                    <a
                      key={name}
                      href={linkTo(link)}
                      onClick={() => {
                        rememberWallet(name);
                        setIsElsewhere(true);
                      }}
                      className={SECONDARY}
                    >
                      {t("Open in {wallet}", { wallet: name })}
                    </a>
                  ))
                ) : isPhone ? null : (
                  <p className="px-4 pb-1 text-[15px] leading-snug text-pretty text-sub">
                    {t("No Solana wallet in this browser. Yours is on your phone? Open the link there, in the browser inside the wallet app.")}
                  </p>
                )}
                <button
                  type="button"
                  disabled={!link}
                  onClick={handleCopy}
                  className={SECONDARY}
                >
                  {isPhone ? t("Another wallet, copy the link") : t("Copy the link")}
                </button>
              </>
            )}
            {isWaiting ? (
              <p className="flex items-center justify-center gap-2 text-[15px] text-sub">
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                {t("Waiting for your signature")}
              </p>
            ) : null}
          </>
        )}
      </SheetBody>
    </Sheet>
  );
}

export const HolderSheet = memo(HolderSheetComponent);
export default HolderSheet;
