import type { Metadata, Viewport } from "next";
import { GoogleAnalytics } from "@next/third-parties/google";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "./cursors.css";
import "./globals.css";
import { OWNER } from "@/_config/owner";
import { LOCALES } from "@/_config/portfolio";
import { LocaleProvider } from "./_i18n/LocaleContext";
import { STORAGE_KEY } from "./_i18n/ui";

const { siteUrl, seoTitle: title, seoDescription: description, socialImage } = OWNER;

/** Tells search engines whose site this is. */
const personSchema = { "@context": "https://schema.org", "@type": "Person", name: OWNER.name, jobTitle: OWNER.jobTitle, url: siteUrl, email: OWNER.email && `mailto:${OWNER.email}`, sameAs: [OWNER.github, OWNER.linkedin].filter(Boolean) };

/**
 * Runs before first paint, so nobody sees the layout change its mind.
 * Without JavaScript the attribute is never set and the CSS falls back to the plain text page.
 * Whether WebGL really works shows when the room opens (createRoom throws, the page turns to text): trying it here held the first paint for half a second.
 * On desktop the room files start loading here too, long before the code that asks for them has arrived. Phones get the text first.
 */
const pickMode = `(function(){var d=document.documentElement,gl=!!window.WebGL2RenderingContext;
if(gl)d.dataset.gl="1";var calm=matchMedia("(prefers-reduced-motion: reduce)").matches;var touch=matchMedia("(pointer: coarse), (max-width: 820px)").matches;
d.dataset.mode=!gl||calm?"text":"room";d.dataset.at="start";try{var l=localStorage.getItem("${STORAGE_KEY}");if(${JSON.stringify(LOCALES)}.indexOf(l)>=0)d.lang=l}catch(e){}
if(!touch&&d.dataset.mode==="room")["room.glb","lm.json","lm_W.webp","lm_R.webp","lm_P.webp","wood.webp","poster.webp"].forEach(function(f){fetch("/room/"+f,{priority:"low"}).then(function(r){return r.blob()}).catch(function(){})})})()`;

export const metadata: Metadata = {
  title, description, metadataBase: new URL(siteUrl), alternates: { canonical: "/" },
  openGraph: { type: "website", url: siteUrl, title, description, siteName: title, images: [{ url: socialImage, width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image", title, description, images: [socialImage] },
  icons: { icon: [{ url: "/icons/icon.svg", type: "image/svg+xml" }, { url: "/icons/icon-32.png", sizes: "32x32", type: "image/png" }], apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#07120d" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang={LOCALES[0]} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: pickMode }} />
        <link rel="preload" href="/fonts/vt323-latin-400-normal.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/vt323-latin-ext-400-normal.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(personSchema).replace(/</g, "\\u003c") }} />
      </head>
      <body>
        <LocaleProvider>{children}</LocaleProvider>
        {process.env.VERCEL && <><Analytics /><SpeedInsights /></>}
        {OWNER.gaId && <GoogleAnalytics gaId={OWNER.gaId} />}
      </body>
    </html>
  );
}
