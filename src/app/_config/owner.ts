/**
 * WHO YOU ARE. Feeds the page title, search results, link previews, the first window,
 * the boot screen, the contact window and the web app manifest.
 */
const name = "Your Name";

export const OWNER = {
  /** Shown everywhere. Accents are fine: the pixel font covers Western, Central European and Turkish letters. */
  name,
  /** Leave a line empty ("") to hide that link. */
  email: "you@example.com",
  linkedin: "https://linkedin.com/in/yourprofile",
  github: "https://github.com/yourusername",

  /** Public address, without a slash at the end. */
  siteUrl: "https://www.yoursite.com",
  /** Browser tab and search results: up to about 60 and 155 characters. */
  seoTitle: `${name} – Your Job Title`,
  seoDescription: "One or two sentences about you and what you build. Search engines and link previews show this.",
  jobTitle: "Your Job Title",
  /** Link preview, 1200 x 630, in /public. */
  socialImage: "/social-preview.jpg",

  /** Name of the computer's operating system. By default your initials: "YN-OS". */
  osName: `${initials(name)}-OS`,
  /** Typed on the login screen. Just for show. */
  loginName: "your.name",
  /** Shown on the boot screen. */
  version: "1.0.0",

  /** Google Analytics 4 ID ("G-..."). Empty: no analytics and no cookies. */
  gaId: "",
};

export function initials(s: string) { return s.split(/\s+/).filter(Boolean).map((w) => w[0].toUpperCase()).join(""); }

/** What the contact window lists. */
export const LINKS = [
  { id: "email", text: OWNER.email, url: OWNER.email && `mailto:${OWNER.email}` },
  { id: "linkedin", text: OWNER.linkedin.replace(/^https?:\/\/(www\.)?/, ""), url: OWNER.linkedin },
  { id: "github", text: OWNER.github.replace(/^https?:\/\/(www\.)?/, ""), url: OWNER.github },
].filter((l) => l.url) as { id: "email" | "linkedin" | "github"; text: string; url: string }[];
