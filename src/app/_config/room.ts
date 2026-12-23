/** WHAT STANDS IN THE ROOM. */
import { OWNER, initials } from "./owner";

export const ROOM = {
  /** Lettering on the front of the computer: model on the left, maker on the right. */
  badge: [`${initials(OWNER.name)}-1`, `${OWNER.name.toUpperCase()} SYSTEMS`],
  /** Dial of the wall clock. */
  clock: "QUARTZ",
  /** On the dark display of the boombox. */
  station: "FM 97.3",
  /** Cassette stickers and VHS spines, in order. */
  tapeColors: ["#e8604c", "#1f8a8a", "#eeb03c", "#8a4fa8"],
  spineColors: ["#e8604c", "#1f8a8a", "#b5488a", "#22355c", "#c9791f", "#2f7d4f", "#6a4fa0"],
};

/**
 * The framed print. Replace /public/room/poster.webp (portrait, about 1000 x 1300) and its caption.
 * `url`: opened by a click on the poster. `credit`: shown in the last window. Many photo licences
 * ask for both, for example { text: "Photo by Someone, CC BY 4.0", url: "https://..." }.
 */
export const POSTER: { caption: string; url?: string; credit?: { text: string; url: string } } = { caption: "SUNSET BAY" };

/** The tapes in the boombox: files in /public/music. An empty list leaves it silent. Only use music you may publish. */
const FMA = "https://freemusicarchive.org/music/holiznacc0/", CC0 = { text: "CC0 1.0", url: "https://creativecommons.org/publicdomain/zero/1.0/" };
export const TRACKS: { file: string; title: string; artist: string; url?: string; license?: { text: string; url: string } }[] = [
  { file: "happy.m4a", title: "Poor, But Happy", artist: "HoliznaCC0", url: `${FMA}busted-guitar-lofi-edit/poor-but-happy/`, license: CC0 },
  { file: "shade.m4a", title: "A Little Shade", artist: "HoliznaCC0", url: `${FMA}lo-fi-and-chill/a-little-shade/`, license: CC0 },
  { file: "dreamed.m4a", title: "Everything You Ever Dreamed", artist: "HoliznaCC0", url: `${FMA}lo-fi-and-chill/everything-you-ever-dreamed/`, license: CC0 },
  { file: "coffee.m4a", title: "Morning Coffee", artist: "HoliznaCC0", url: `${FMA}lo-fi-and-chill/morning-coffee/`, license: CC0 },
];
