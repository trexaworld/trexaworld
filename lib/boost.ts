/** What bringing somebody new is worth: a holder's pace for a while. */
export const BOOST_MINUTES = 10;
export const BOOSTS_PER_DAY = 6;
/** Says nothing about whose link it is. */
export const INVITE_CODE = /^[a-z0-9]{10}$/;

/** As the server tells the page. Seconds, since a phone's clock may be off. */
export interface Boost {
  secondsLeft: number;
  /** It started with this very answer. */
  isNew: boolean;
}
