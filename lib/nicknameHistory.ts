import { getRedisClient } from "@/lib/redis";

const MAX_KEPT = 10;
/** Which browser gave a nickname up: name key to owner key. */
const FORMER_KEY = "nick:former";
const oldNamesKey = (ownerKey: string) => `nick:old:${ownerKey}`;

const shared = globalThis as typeof globalThis & {
  __oldNames?: Map<string, string[]>;
  __formerOwners?: Map<string, string>;
};

/** Losing one of these is no reason to refuse a new nickname. */
export async function rememberOldName(
  ownerKey: string,
  name: string,
  nameKey: string,
): Promise<void> {
  const redis = getRedisClient();
  if (!redis) {
    const names = (shared.__oldNames ??= new Map());
    names.set(ownerKey, [name, ...(names.get(ownerKey) ?? [])].slice(0, MAX_KEPT));
    (shared.__formerOwners ??= new Map()).set(nameKey, ownerKey);
    return;
  }
  try {
    await redis
      .pipeline()
      .lpush(oldNamesKey(ownerKey), name)
      .ltrim(oldNamesKey(ownerKey), 0, MAX_KEPT - 1)
      .hset(FORMER_KEY, { [nameKey]: ownerKey })
      .exec();
  } catch (error) {
    console.error("[nickname] Could not keep the old name:", error);
  }
}

/** Newest first. */
export async function getOldNames(ownerKey: string): Promise<string[]> {
  const redis = getRedisClient();
  if (!redis) return shared.__oldNames?.get(ownerKey) ?? [];
  const names = await redis.lrange<unknown>(oldNamesKey(ownerKey), 0, -1);
  // A nickname made of digits comes back as a number.
  return names.map(String);
}

export async function getFormerOwner(nameKey: string): Promise<string | null> {
  const redis = getRedisClient();
  if (!redis) return shared.__formerOwners?.get(nameKey) ?? null;
  const owner = await redis.hget<unknown>(FORMER_KEY, nameKey);
  return owner == null ? null : String(owner);
}
