import { AMMO_DRAWINGS, AMMO_EMOJI, type Ammo } from "@/lib/ammo";

/** As large as the text around it. */
export function AmmoIcon({ ammo }: { ammo: Ammo }) {
  const drawing = AMMO_DRAWINGS[ammo];
  return drawing ? (
    <span
      aria-hidden="true"
      className="inline-block h-[1.1em] w-[1.1em] bg-contain bg-center bg-no-repeat align-[-0.15em]"
      style={{ backgroundImage: `url(${drawing})` }}
    />
  ) : (
    <span aria-hidden="true">{AMMO_EMOJI[ammo]}</span>
  );
}
