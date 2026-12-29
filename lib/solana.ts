import crypto from "node:crypto";

import { COIN_ADDRESS } from "@/lib/brand";

const RPC_URL =
  process.env.SOLANA_RPC_URL?.trim() || "https://api.mainnet-beta.solana.com";
const TIMEOUT_MS = 6_000;

const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

const SYSTEM_PROGRAM = "11111111111111111111111111111111";
/** What comes before the 32 bytes of an Ed25519 key in the format Node reads. */
const KEY_PREFIX = Buffer.from("302a300506032b6570032100", "hex");

/** A Solana address is 32 bytes, written in base 58. */
function readAddress(text: string): Buffer | null {
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(text)) return null;
  let value = BigInt(0);
  for (const letter of text) {
    value = value * BigInt(58) + BigInt(ALPHABET.indexOf(letter));
  }
  const hex = value.toString(16).padStart(64, "0");
  if (hex.length > 64) return null;
  const bytes = Buffer.from(hex, "hex");
  const zeros = text.match(/^1*/)![0].length;
  const isCanonical = bytes.findIndex((byte) => byte !== 0) === zeros;
  return isCanonical ? bytes : null;
}

/** Whether the owner of this wallet signed exactly this text. */
export function hasSigned(
  wallet: string,
  message: string,
  signature: Buffer,
): boolean {
  // Nobody's wallet, but its "key" is one of the few anybody can sign for.
  if (wallet === SYSTEM_PROGRAM) return false;
  const bytes = readAddress(wallet);
  if (!bytes || signature.length !== 64) return false;
  try {
    const key = crypto.createPublicKey({
      key: Buffer.concat([KEY_PREFIX, bytes]),
      format: "der",
      type: "spki",
    });
    return crypto.verify(null, Buffer.from(message), key, signature);
  } catch {
    return false;
  }
}

async function rpc<T>(method: string, params: unknown[]): Promise<T> {
  const response = await fetch(RPC_URL, {
    method: "POST",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`[solana] ${method}: ${response.status}`);
  const data = (await response.json()) as { result?: T; error?: { message: string } };
  if (data.error || data.result === undefined) {
    throw new Error(`[solana] ${method}: ${data.error?.message ?? "no result"}`);
  }
  return data.result;
}

/** How many coins a wallet holds right now, straight from the chain. */
export async function countCoins(wallet: string): Promise<number> {
  const { value } = await rpc<{
    value: Array<{
      account: {
        data: { parsed: { info: { tokenAmount: { uiAmount: number | null } } } };
      };
    }>;
  }>("getTokenAccountsByOwner", [
    wallet,
    { mint: COIN_ADDRESS },
    { encoding: "jsonParsed", commitment: "confirmed" },
  ]);
  return value.reduce(
    (sum, { account }) => sum + (account.data.parsed.info.tokenAmount.uiAmount ?? 0),
    0,
  );
}
