/** Read the same in every language, and short enough to stay under the limit. */
const FIRST = [
  "Iron", "Turbo", "Captain", "Mega", "Cosmic", "Silent", "Lucky", "Royal", "Atomic",
  "Pixel", "Rapid", "Golden", "Lunar", "Solar", "Super", "Grumpy", "Sleepy", "Electric",
] as const;
const SECOND = [
  "Falcon", "Panda", "Rocket", "Comet", "Tiger", "Cactus", "Dragon", "Viking", "Waffle",
  "Penguin", "Shark", "Phoenix", "Badger", "Ninja", "Potato", "Meteor", "Wolf", "Yeti",
] as const;

const oneOf = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)] as T;

const SUGGESTED = new RegExp(`^(${FIRST.join("|")})(${SECOND.join("|")})\\d{2}$`, "i");

/** Both words of a nickname the site came up with, or null for one of their own. */
export const getSuggestedWords = (name: string): string | null => {
  const [, first, second] = SUGGESTED.exec(name) ?? [];
  return first && second ? `${first}${second}`.toLowerCase() : null;
};

/** A nickname to start with, for whoever just wants to press the button. */
export const suggestName = () =>
  `${oneOf(FIRST)}${oneOf(SECOND)}${10 + Math.floor(Math.random() * 90)}`;
