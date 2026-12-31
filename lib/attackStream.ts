import type { CountryDefinition } from "@/data/countries";
import type { Ammo } from "@/lib/ammo";

export interface Strike {
  from: CountryDefinition;
  to: CountryDefinition;
  /** The camera follows the visitor's own attacks. */
  isOwn: boolean;
  ammo?: Ammo;
}

type StrikeListener = (strike: Strike) => void;

/**
 * Attacks taking off. In a crowd that is several a second, so they go straight
 * to the globe and the feed instead of through a render of the whole page.
 */
export class AttackStream {
  private strikeListeners = new Set<StrikeListener>();
  private feedListeners = new Set<() => void>();
  private shownNumber = 0;

  strike(strike: Strike) {
    this.strikeListeners.forEach((listener) => listener(strike));
  }

  /** The feed lists attacks up to this number. */
  show(number: number) {
    if (number <= this.shownNumber) return;
    this.shownNumber = number;
    this.feedListeners.forEach((listener) => listener());
  }

  readonly onStrike = (listener: StrikeListener) => {
    this.strikeListeners.add(listener);
    return () => void this.strikeListeners.delete(listener);
  };

  readonly onShow = (listener: () => void) => {
    this.feedListeners.add(listener);
    return () => void this.feedListeners.delete(listener);
  };

  readonly getShownNumber = () => this.shownNumber;
}
