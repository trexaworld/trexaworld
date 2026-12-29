"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

import { BrandLogo } from "@/components/BrandLogo";
import { callHolder, useWallets, WalletButtons } from "@/components/WalletButtons";
import {
  HOLDER_COOLDOWN_SECONDS,
  HOLDER_MIN_USD,
  type Holding,
  type Ticket,
} from "@/lib/holder";
import { formatCompactNumber } from "@/lib/utils";

/** A wallet app puts its wallet into the page a moment after it opens. */
const WALLET_COMES_WITHIN_MS = 2_000;

export function VerifyWallet() {
  const wallets = useWallets();
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [holding, setHolding] = useState<Holding | null>(null);
  const [hasWaited, setHasWaited] = useState(false);

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("t") ?? "";
    void callHolder<Ticket>("POST", { ticket: code }).then((answer) => {
      if (answer.error === undefined) setTicket(answer);
      else setError(answer.error);
    });
    const timer = window.setTimeout(() => setHasWaited(true), WALLET_COMES_WITHIN_MS);
    return () => window.clearTimeout(timer);
  }, []);

  let title = "Prove it's your wallet";
  let text = `One free signature and ${ticket?.name ?? "you"} can attack every ${HOLDER_COOLDOWN_SECONDS} seconds. It moves nothing and gives no access.`;
  if (error) {
    title = "Start again";
    text = error;
  } else if (holding) {
    title = holding.isHolder ? "Done" : "Not enough yet";
    text = holding.isHolder
      ? `${ticket?.name ?? "You"} can attack every ${HOLDER_COOLDOWN_SECONDS} seconds now. Go back to the site.`
      : `This wallet needs ${formatCompactNumber(holding.missingTokens)} more coins to reach $${HOLDER_MIN_USD}. It counts by itself once it does.`;
  } else if (wallets.length === 0 && hasWaited) {
    title = "Open this in your wallet";
    text =
      "No wallet here. Copy this page's address and open it in the browser inside your wallet app.";
  }
  const isWorking = !error && !holding && !(wallets.length === 0 && hasWaited);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-page px-6 text-center">
      <BrandLogo size={64} />
      <h1 className="mt-6 text-[28px] leading-tight font-bold tracking-[-0.022em] text-ink">
        {title}
      </h1>
      <p className="mt-2 max-w-[340px] text-[17px] leading-snug text-pretty text-sub">
        {text}
      </p>
      <div className="mt-8 w-full max-w-[340px] space-y-2.5">
        {!isWorking ? null : wallets.length === 0 || !ticket ? (
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-sub" aria-label="Loading" />
        ) : (
          <WalletButtons wallets={wallets} ticket={ticket} onLinked={setHolding} />
        )}
      </div>
    </main>
  );
}
