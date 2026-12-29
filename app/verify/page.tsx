import type { Metadata } from "next";

import { VerifyWallet } from "@/components/VerifyWallet";

export const metadata: Metadata = {
  title: "Verify your wallet",
  robots: { index: false },
};

/** Opened inside a wallet app, which does not know who the player is. */
export default function VerifyPage() {
  return <VerifyWallet />;
}
