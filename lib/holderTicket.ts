import crypto from "node:crypto";

import { getServerEnv } from "@/lib/env";
import { HOLDER_COOLDOWN_SECONDS, type Ticket } from "@/lib/holder";

/** Long enough to switch to a wallet app, short enough not to lie around. */
const LASTS_MS = 15 * 60_000;
const IV_BYTES = 12;
const TAG_BYTES = 16;

interface Owner {
  ownerKey: string;
  name: string;
  expiresAt: number;
}

function getKey(): Buffer {
  return crypto
    .createHash("sha256")
    .update(`holder-ticket:${getServerEnv().DNS_HASH_SECRET || "misanthropic-local"}`)
    .digest();
}

/**
 * The name is in there on purpose: whoever is sent somebody else's link sees
 * whose attacks their wallet would speed up.
 */
function messageFor(ticket: string, name: string): string {
  const code = crypto.createHash("sha256").update(ticket).digest("hex").slice(0, 16);
  return [
    "getmisanthropic.xyz",
    "",
    `Use this wallet for the player "${name}", who then attacks every ${HOLDER_COOLDOWN_SECONDS} seconds.`,
    "",
    "This is free. It moves nothing and gives no access to your wallet.",
    "",
    `Code: ${code}`,
  ].join("\n");
}

/**
 * Says for which player a wallet signs. Encrypted, so it can travel in a link:
 * the browser inside a wallet app does not know who the player is.
 */
export function createTicket(player: { ownerKey: string; name: string }): Ticket {
  const owner: Owner = {
    ownerKey: player.ownerKey,
    name: player.name,
    expiresAt: Date.now() + LASTS_MS,
  };
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv("aes-256-gcm", getKey(), iv);
  const sealed = Buffer.concat([
    cipher.update(JSON.stringify(owner), "utf8"),
    cipher.final(),
  ]);
  const ticket = Buffer.concat([iv, cipher.getAuthTag(), sealed]).toString("base64url");
  return { ticket, name: player.name, message: messageFor(ticket, player.name) };
}

/** Null when it is made up, changed or too old. */
export function openTicket(ticket: string): (Ticket & { ownerKey: string }) | null {
  try {
    const bytes = Buffer.from(ticket, "base64url");
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      getKey(),
      bytes.subarray(0, IV_BYTES),
      { authTagLength: TAG_BYTES },
    );
    decipher.setAuthTag(bytes.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
    const { ownerKey, name, expiresAt } = JSON.parse(
      Buffer.concat([
        decipher.update(bytes.subarray(IV_BYTES + TAG_BYTES)),
        decipher.final(),
      ]).toString("utf8"),
    ) as Owner;
    if (expiresAt < Date.now()) return null;
    return { ownerKey, name, ticket, message: messageFor(ticket, name) };
  } catch {
    return null;
  }
}
