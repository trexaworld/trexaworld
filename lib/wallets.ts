/**
 * Finds the Solana wallets in this browser and asks one to sign a text, through
 * the Wallet Standard that Phantom, Solflare, Jupiter and the others share
 * (https://github.com/wallet-standard/wallet-standard).
 */

const CONNECT = "standard:connect";
const SIGN = "solana:signMessage";

interface WalletAccount {
  address: string;
  features: readonly string[];
}

export interface Wallet {
  name: string;
  /** A data: image. */
  icon: string;
  chains: readonly string[];
  features: {
    [CONNECT]?: {
      connect(): Promise<{ accounts: readonly WalletAccount[] }>;
    };
    [SIGN]?: {
      signMessage(input: {
        account: WalletAccount;
        message: Uint8Array;
      }): Promise<ReadonlyArray<{ signature: Uint8Array }>>;
    };
  };
}

interface WalletApi {
  register(...wallets: Wallet[]): () => void;
}

const NONE: readonly Wallet[] = [];
let found = NONE;
let isListening = false;
const listeners = new Set<() => void>();

function register(...wallets: Wallet[]) {
  const usable = wallets.filter(
    (wallet) =>
      wallet.features[CONNECT] &&
      wallet.features[SIGN] &&
      wallet.chains.some((chain) => chain.startsWith("solana:")) &&
      !found.some(({ name }) => name === wallet.name),
  );
  if (usable.length > 0) {
    found = [...found, ...usable];
    for (const listener of listeners) listener();
  }
  return () => undefined;
}

/** Wallets may arrive before or after the page, so both ways are open. */
export function onWallets(listener: () => void): () => void {
  listeners.add(listener);
  if (!isListening) {
    isListening = true;
    const api: WalletApi = Object.freeze({ register });
    window.addEventListener("wallet-standard:register-wallet", (event) => {
      (event as CustomEvent<(api: WalletApi) => void>).detail(api);
    });
    window.dispatchEvent(
      new CustomEvent("wallet-standard:app-ready", { detail: api }),
    );
  }
  return () => {
    listeners.delete(listener);
  };
}

export const getWallets = (): readonly Wallet[] => found;
export const getNoWallets = (): readonly Wallet[] => NONE;

/** Throws when they say no in the wallet. */
export async function signWith(
  wallet: Wallet,
  message: string,
): Promise<{ wallet: string; signature: string }> {
  const { accounts } = await wallet.features[CONNECT]!.connect();
  const account = accounts.find(({ features }) => features.includes(SIGN));
  if (!account) throw new Error("No account can sign");
  const [signed] = await wallet.features[SIGN]!.signMessage({
    account,
    message: new TextEncoder().encode(message),
  });
  return {
    wallet: account.address,
    signature: btoa(String.fromCharCode(...signed!.signature)),
  };
}

/** Opens a page in the browser inside a wallet app. */
export const WALLET_APPS = [
  { name: "Phantom", base: "https://phantom.com/ul/browse/" },
  { name: "Solflare", base: "https://solflare.com/ul/v1/browse/" },
].map(({ name, base }) => ({
  name,
  linkTo: (url: string) =>
    `${base}${encodeURIComponent(url)}?ref=${encodeURIComponent(new URL(url).origin)}`,
}));
