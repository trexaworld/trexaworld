/**
 * Companies that rent out servers, by the number of their network. Homes and
 * phones are never on these; VPNs and bots mostly are. Checked against the
 * RIPE registry. iCloud Private Relay (Cloudflare, Akamai, Fastly) is left out
 * on purpose: many iPhones use it without knowing.
 */
const HOSTING_NETWORKS = new Set([
  // Made for VPNs: Mullvad, Proton, NordVPN's PacketHub, Datacamp, M247
  9009, 39351, 51852, 60068, 62371, 136787, 141039, 147049, 199218, 206092,
  207137, 208172, 209103, 212238, 216025,
  // Large clouds
  8075, 14061, 14618, 16276, 16509, 20473, 24940, 31898, 45102, 63949, 132203,
  213230, 396982,
  // Rented servers
  906, 3214, 3223, 4785, 7203, 8560, 9312, 11878, 12876, 25369, 28753, 29802, 30633,
  32489, 33387, 34549, 35913, 36352, 40021, 42831, 43350, 44592, 46475, 46562,
  47583, 49981, 51167, 53667, 55286, 58061, 59253, 60781, 62240, 62904, 63023,
  137409, 197540, 198093, 199524, 200651, 202422, 202425, 210644, 216246,
  395954, 397423,
]);

const CLOUDFLARE = 13335;
/** Browsers iCloud Private Relay can be behind: all on iPhones, Safari on a Mac. */
const MAY_BE_RELAY = /iPhone|iPad|Macintosh(?!.*(?:Chrome|Firefox|Edg)\/)/;

/** Anything else that comes out of Cloudflare is WARP, a VPN like the others. */
export function isHostingNetwork(asn: string | null, userAgent: string | null): boolean {
  const network = Number(asn);
  if (network === CLOUDFLARE) return !MAY_BE_RELAY.test(userAgent ?? "");
  return HOSTING_NETWORKS.has(network);
}
