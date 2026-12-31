/** What holding the coin is worth in the game. Checked at the current price. */
export const HOLDER_MIN_USD = 10;
/** Everybody else waits a minute. Nothing makes a holder's wait shorter. */
export const HOLDER_COOLDOWN_SECONDS = 30;

export interface Holding {
  /** Only the ends, enough to recognise your own. */
  wallet: string;
  usd: number;
  isHolder: boolean;
  /** How many more coins it takes. */
  missingTokens: number;
}

/** What a wallet is asked to sign, and the ticket saying for whom. */
export interface Ticket {
  ticket: string;
  message: string;
  name: string;
}
