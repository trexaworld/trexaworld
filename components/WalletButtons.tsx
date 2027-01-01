"use client";

import { useState, useSyncExternalStore } from "react";

import { type Holding, type Ticket } from "@/lib/holder";
import {
  getNoWallets,
  getWallets,
  lastUsedFirst,
  onWallets,
  rememberWallet,
  signWith,
  type Wallet,
} from "@/lib/wallets";
import { useT } from "@/components/LanguageProvider";

export const PRIMARY =
  "press flex min-h-[52px] w-full items-center justify-center gap-2.5 attack-button rounded-[18px] px-5 board text-[25px] leading-none text-white";
export const SECONDARY =
  "press flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-[18px] bg-fill px-5 text-[17px] font-semibold text-ink hover:bg-fill-strong";

type Answer<T> = (T & { error?: undefined }) | { error: string };

export async function callHolder<T>(
  method: "GET" | "POST" | "PUT" | "DELETE",
  body?: object,
): Promise<Answer<T>> {
  try {
    const response = await fetch("/api/holder", {
      method,
      headers: { "Content-Type": "application/json" },
      body: body && JSON.stringify(body),
      // It asks the blockchain, which can take its time.
      signal: AbortSignal.timeout(25_000),
    });
    return await response.json();
  } catch {
    return { error: "Couldn't check. Look at your connection." };
  }
}

export function useWallets(): readonly Wallet[] {
  return useSyncExternalStore(onWallets, getWallets, getNoWallets);
}

/** One button for every wallet in this browser. Signing is free. */
export function WalletButtons({
  wallets,
  ticket,
  onLinked,
}: {
  wallets: readonly Wallet[];
  ticket: Ticket | null;
  onLinked: (holding: Holding) => void;
}) {
  const t = useT();
  const [busyWith, setBusyWith] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleClick = async (wallet: Wallet) => {
    if (!ticket || busyWith) return;
    setBusyWith(wallet.name);
    setError(null);
    const proof = await signWith(wallet, ticket.message).catch(() => null);
    if (proof) {
      rememberWallet(wallet.name);
      const answer = await callHolder<{ holding: Holding }>("PUT", {
        ticket: ticket.ticket,
        ...proof,
      });
      if (answer.error === undefined) onLinked(answer.holding);
      else setError(answer.error);
    } else {
      setError(t("{wallet} didn't sign. Nothing changed.", { wallet: wallet.name }));
    }
    setBusyWith(null);
  };

  return (
    <>
      {error ? (
        <p role="alert" className="px-5 text-[13px] text-accent-text">
          {t(error)}
        </p>
      ) : null}
      {lastUsedFirst(wallets).map((wallet) => (
        <button
          key={wallet.name}
          type="button"
          disabled={!ticket || busyWith !== null}
          onClick={() => handleClick(wallet)}
          className={wallets.length === 1 ? PRIMARY : SECONDARY}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- a data: image from the wallet */}
          <img src={wallet.icon} alt="" className="h-6 w-6 rounded-md" />
          {busyWith === wallet.name
            ? t("Look at {wallet}", { wallet: wallet.name })
            : t("Verify with {wallet}", { wallet: wallet.name })}
        </button>
      ))}
    </>
  );
}
