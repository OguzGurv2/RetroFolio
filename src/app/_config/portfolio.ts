/**
 * WHAT YOU SHOW. Everything on the computer's screen, the cassettes and the VHS shelf,
 * and the same content as plain HTML for search engines, screen readers and the text view.
 */
import type { Locale } from "@/_i18n/ui";

export interface Project {
  name: string;
  year?: string;
  /** Two or three sentences: about 260 characters fit on the screen. */
  text: string;
  /** Small line under the text, usually the tools. */
  stack?: string;
  /** Source code and live demo. Leave either one out to hide its button. */
  code?: string;
  demo?: string;
  /**
   * Picture beside the text. One of the moving ones, or your own image from /public,
   * for example "/covers/shop.png". It is cropped to 64:78 and reduced to a few colours.
   */
  cover?: "computer" | "pipeline" | "house" | "timer" | `/${string}`;
}
export interface Portfolio {
  /** The first window. */
  role: string;
  place: string;
  intro: string;
  /** The last window. */
  ending: string;
  /** ABOUT.exe. `list` puts a dash before every line. */
  about: { title: string; body: string[]; list?: boolean }[];
  /** One to four of them get a cassette. Any more appear in the text view. */
  projects: Project[];
  /** One to seven VHS tapes. */
  skills: { title: string; items: string }[];
  /** Link below the projects in the text view. */
  more?: { label: string; url: string };
}

export const en: Portfolio = {
  role: "Your Job Title",
  place: "Your City · open to work",
  intro: "One sentence about what you build and for whom.",
  ending: "The coffee is still warm. If you are hiring or building something, write to me.",
  about: [
    { title: "Who am I?", body: [
      "Your role and what you are good at. Two or three short paragraphs fit well here.",
      "Mention the kind of work you enjoy and one thing you are proud of.",
      "Say where you live and what you are looking for.",
    ] },
    { title: "Background", list: true, body: [
      "Current role @ Company (2024–Present).",
      "Earlier role @ Another Company (2022–2024).",
      "Degree, University (2022).",
    ] },
    { title: "Stack", body: ["TypeScript · React · Next.js · Node.js · PostgreSQL"] },
  ],
  projects: [
    { name: "Project One", year: "2026", cover: "computer", stack: "Next.js · TypeScript · Three.js", code: "https://github.com/yourusername/project-one",
      text: "What it is, who it is for and what makes it interesting. This cassette goes into the deck first, so start with your best work." },
    { name: "Project Two", year: "2026", cover: "pipeline", stack: "Node.js · Redis · Docker", code: "https://github.com/yourusername/project-two", demo: "https://example.com",
      text: "Describe a problem and how you solved it. The picture on the left is one of four built-in covers. Your own image works too." },
    { name: "Project Three", year: "2025", cover: "house", stack: "React · NestJS · PostgreSQL", code: "https://github.com/yourusername/project-three", demo: "https://example.com",
      text: "Results are better than features: how many people use it, what got faster, what it earned." },
    { name: "Project Four", year: "2025", cover: "timer", stack: "Flutter · Firebase", demo: "https://example.com",
      text: "Four cassettes are the limit. With fewer projects the story simply gets shorter." },
  ],
  skills: [
    { title: "Languages", items: "TypeScript · JavaScript · Python · SQL" },
    { title: "Frontend", items: "React · Next.js · Tailwind CSS · Three.js" },
    { title: "Mobile", items: "Flutter · React Native" },
    { title: "Backend", items: "Node.js · NestJS · Express.js · GraphQL" },
    { title: "Databases", items: "PostgreSQL · Redis · SQLite" },
    { title: "Cloud & Testing", items: "Docker · GitHub Actions · AWS · Vercel · Vitest · Playwright" },
    { title: "Collaboration", items: "Code review · Agile · Jira" },
  ],
  more: { label: "More on GitHub", url: "https://github.com/yourusername?tab=repositories" },
};

/** A second language, switched off. Translate it, then add `tr` to PORTFOLIO below. */
export const tr: Portfolio = {
  role: "Unvanın",
  place: "Şehrin · yeni işlere açık",
  intro: "Ne geliştirdiğini ve kimin için geliştirdiğini anlatan bir cümle.",
  ending: "Kahve hâlâ sıcak. İşe alım yapıyorsan ya da bir şey geliştiriyorsan bana yaz.",
  about: [
    { title: "Ben Kimim?", body: ["Ne iş yaptığın ve nelerde iyi olduğun. Buraya iki üç kısa paragraf iyi gider.", "Sevdiğin iş türünden ve gurur duyduğun bir şeyden bahset.", "Nerede yaşadığını ve ne aradığını yaz."] },
    { title: "Geçmiş", list: true, body: ["Şimdiki görevin @ Şirket (2024–Halen).", "Önceki görevin @ Başka Şirket (2022–2024).", "Bölüm, Üniversite (2022)."] },
    { title: "Teknolojiler", body: ["TypeScript · React · Next.js · Node.js · PostgreSQL"] },
  ],
  projects: en.projects.map((p, i) => ({ ...p, name: `Proje ${["Bir", "İki", "Üç", "Dört"][i]}`, text: "Ne olduğunu, kimin için yapıldığını ve onu ilginç kılan şeyi anlat." })),
  skills: en.skills.map((s, i) => ({ ...s, title: ["Diller", "Frontend", "Mobil", "Backend", "Veritabanı", "Bulut & Test", "Ekip Çalışması"][i] })),
  more: { label: "GitHub'da daha fazlası", url: en.more!.url },
};

/** The languages of your site, the default one first. With two or more, a switch appears in the menu bar: `{ en, tr }`. */
export const PORTFOLIO: Partial<Record<Locale, Portfolio>> = { en };

export const LOCALES = Object.keys(PORTFOLIO) as Locale[];
export const portfolio = (l: Locale): Portfolio => PORTFOLIO[l] ?? PORTFOLIO[LOCALES[0]]!;
/** How many projects get a cassette and how many skills a tape. */
export const TAPES = Math.min(4, portfolio(LOCALES[0]).projects.length), SPINES = Math.min(7, portfolio(LOCALES[0]).skills.length);
