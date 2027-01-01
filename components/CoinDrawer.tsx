"use client";

import { memo, useState } from "react";
import { Check, ChevronRight, Copy, LineChart, Zap } from "lucide-react";
import { toast } from "sonner";

import { useT } from "@/components/LanguageProvider";
import { BrandLogo } from "@/components/BrandLogo";
import { CoinChart } from "@/components/CoinChart";
import { Sheet, SheetBody } from "@/components/Sheet";
import { XLogo } from "@/components/XLogo";
import { useCoinCharts } from "@/hooks/useCoin";
import {
  COIN_ADDRESS,
  COIN_BUY_URL,
  COIN_CHART_URL,
  COIN_TAGLINE,
  COIN_TICKER,
  X_HANDLE,
  X_URL,
} from "@/lib/brand";
import type { CoinStats } from "@/lib/coin";
import { HOLDER_COOLDOWN_SECONDS, HOLDER_MIN_USD } from "@/lib/holder";
import { postOnX } from "@/lib/share";
import { formatCompactNumber } from "@/lib/utils";

const LINK_ICON = "h-5 w-[30px] shrink-0 text-ink";

function Arrow() {
  return <ChevronRight className="h-4 w-4 text-sub opacity-50" strokeWidth={2.6} />;
}

function Stat({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="bg-cell px-4 py-3">
      <dt className="text-[13px] text-sub">{label}</dt>
      <dd className="mt-0.5 text-[17px] font-semibold text-ink tabular-nums">
        {value ?? "\u2013"}
      </dd>
    </div>
  );
}

const dollars = (value: number | null | undefined) =>
  value == null ? null : `$${formatCompactNumber(value)}`;

function CoinDrawerComponent({
  open,
  instant,
  stats,
  isHolder,
  onHolderClick,
  onClose,
}: {
  open: boolean;
  instant: boolean;
  stats: CoinStats | null;
  isHolder: boolean;
  onHolderClick: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const charts = useCoinCharts(open);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(COIN_ADDRESS);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1_800);
    } catch {
      toast.error(t("Couldn't copy the address."));
    }
  };

  return (
    <Sheet
      open={open}
      instant={instant}
      isTab
      onClose={onClose}
      label={t("The coin")}
      header={
        <div className="flex items-center gap-3.5">
          <span className="coin" data-open={open}>
            <BrandLogo size={46} className="rounded-full" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 lang="en" className="board truncate text-[34px] leading-[0.95] text-ink max-[350px]:text-[28px]">
              {COIN_TICKER}
            </h2>
            <p className="truncate text-[15px] text-sub max-[350px]:text-[13px]">
              {COIN_TAGLINE}
            </p>
          </div>
        </div>
      }
    >
      <SheetBody isTab>
        <section
          aria-label={t("Price")}
          className="overflow-hidden rounded-[18px] bg-cell px-5 pt-5 pb-4"
        >
          <CoinChart charts={charts} stats={stats} />
        </section>

        <a
          href={COIN_BUY_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="press mt-4 flex min-h-[52px] w-full items-center justify-center attack-button rounded-[18px] board text-[25px] leading-none text-white"
        >
          {t("Buy on {site}", { site: "pump.fun" })}
        </a>

        <button
          type="button"
          onClick={onHolderClick}
          className="press mt-2.5 flex w-full items-center gap-3.5 rounded-[18px] bg-cell px-4 py-3.5 text-start"
        >
          <Zap className="h-6 w-6 shrink-0 text-gold-text" strokeWidth={2.2} />
          <span className="min-w-0 flex-1">
            <span className="block text-[17px] leading-snug font-semibold text-ink">
              {t("Attack every {seconds} seconds", { seconds: HOLDER_COOLDOWN_SECONDS })}
            </span>
            <span className="block text-[15px] leading-snug text-sub">
              {isHolder
                ? t("On. You hold enough.")
                : t("Hold ${usd} and prove it, free", { usd: HOLDER_MIN_USD })}
            </span>
          </span>
          <Arrow />
        </button>

        <button
          type="button"
          onClick={handleCopy}
          aria-label={t("Copy contract address")}
          className="press mt-2.5 flex w-full items-center gap-3 rounded-[18px] bg-cell px-4 py-3 text-start"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] text-sub">{t("Contract address (CA)")}</span>
            <span className="mt-0.5 block text-[15px] leading-snug font-medium break-all text-ink">
              {COIN_ADDRESS}
            </span>
          </span>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-fill text-ink">
            {copied ? (
              <Check className="h-[18px] w-[18px] text-up" strokeWidth={2.6} />
            ) : (
              <Copy className="h-[17px] w-[17px]" strokeWidth={2.2} />
            )}
          </span>
        </button>

        <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-[24px] bg-line">
          <Stat label={t("Market cap")} value={dollars(stats?.marketCap)} />
          <Stat label={t("Volume, 24h")} value={dollars(stats?.volume24h)} />
          <Stat label={t("Liquidity")} value={dollars(stats?.liquidity)} />
          <Stat
            label={t("Buys / sells, 24h")}
            value={
              stats?.buys24h == null || stats.sells24h == null
                ? null
                : `${formatCompactNumber(stats.buys24h)} / ${formatCompactNumber(stats.sells24h)}`
            }
          />
        </dl>

        <ul className="group-list mt-4">
          <li>
            <a
              href={COIN_CHART_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="row"
            >
              <LineChart className={LINK_ICON} strokeWidth={2} />
              <span className="flex-1 text-[17px] text-ink">{t("Full chart")}</span>
              <Arrow />
            </a>
          </li>
          <li>
            <a href={X_URL} target="_blank" rel="noopener noreferrer" className="row">
              <XLogo className={LINK_ICON} />
              <span className="flex-1 text-[17px] text-ink">{t("Follow {handle}", { handle: `@${X_HANDLE}` })}</span>
              <Arrow />
            </a>
          </li>
          <li>
            <button
              type="button"
              onClick={() =>
                postOnX(
                  `${COIN_TAGLINE}.\n\n${COIN_TICKER} @${X_HANDLE}`,
                )
              }
              className="row"
            >
              <XLogo className={LINK_ICON} />
              <span className="flex-1 text-[17px] text-ink">{t("Post about it")}</span>
              <Arrow />
            </button>
          </li>
        </ul>
        <p className="px-4 pt-2.5 text-[13px] text-sub">
          {t("Live data from DexScreener and GeckoTerminal. You never need a wallet to play here.")}
        </p>
      </SheetBody>
    </Sheet>
  );
}

export const CoinDrawer = memo(CoinDrawerComponent);
export default CoinDrawer;
