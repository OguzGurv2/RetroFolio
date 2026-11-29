<div align="center">

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/media/retrofolio-cover.png" />
  <img src="docs/media/retrofolio-cover.gif" width="320" alt="RetroFolio wordmark below an illustrated terminal monitor" />
</picture>

# RetroFolio

A portfolio template with an interactive CRT desktop and a separate mobile layout.

[![Next.js](https://img.shields.io/badge/Next.js_15-111811?style=for-the-badge&logo=nextdotjs)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Three.js](https://img.shields.io/badge/Three.js-111811?style=for-the-badge&logo=threedotjs)](https://threejs.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_v4-274A30?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)

[![Version](https://img.shields.io/badge/version-1.1.1-274a30?style=flat-square)](#changelog)
[![License: MIT](https://img.shields.io/badge/License-MIT-274a30?style=flat-square)](LICENSE)

</div>

---

## What's New? · Live demo links

Project entries can link to a live demo on both desktop and mobile. Set `liveDemoLink` on a section in `portfolio.ts`. Version 1.1.0 introduced locale switching. The language toggle appears when at least two locales are configured. [Changelog](#changelog)

## Table of Contents

- [Demo](#demo)
  - [Browser walkthrough](#browser-walkthrough)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
- [Making It Your Own](#making-it-your-own)
- [Versioning](#versioning)
- [Deploying to Vercel](#deploying-to-vercel)
- [Project Structure](#project-structure)
- [Architecture Notes](#architecture-notes)
- [Customising the Theme](#customising-the-theme)
- [Changelog](#changelog)
- [Roadmap](#roadmap)
- [License](#license)

---

## Demo

[Explore the original portfolio](https://www.oguzgur.com/) · [Run the template locally](#getting-started)

<table>
  <tr>
    <td align="center"><b>Desktop</b></td>
    <td align="center"><b>Mobile</b></td>
  </tr>
  <tr>
    <td valign="top">
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcset="docs/media/desktop.png" />
        <img src="public/web.gif" width="720" alt="RetroFolio desktop moving and closing its About window" />
      </picture>
    </td>
    <td valign="top">
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcset="docs/media/mobile.png" />
        <img src="public/mobile.gif" width="232" alt="Mobile RetroFolio opening About from the home screen" />
      </picture>
    </td>
  </tr>
</table>

### Browser walkthrough

1. On desktop, scroll down to start the intro. The boot and login sequence follows automatically.
2. Drag the **ABOUT.exe** title bar to move the window. Close it with **×**, then click **ABOUT.exe** in the taskbar to reopen it.
3. On a phone, wait for the splash screen to finish. Open **About** from the home grid or bottom navigation and select **Home** to return.

The captures show the template running locally. Visit `/d` or `/m` directly to try either layout.

---

## Features

| Feature | Description |
| --- | --- |
| **CRT desktop** | Draggable windows, a taskbar, a 125-frame intro and a simulated login. A custom WebGL shader adds scanlines, barrel distortion, chromatic aberration and vignette. |
| **Mobile navigation** | A separate interface with a splash screen, a clock, a home grid and a persistent bottom bar. |
| **Adaptive routing** | Middleware serves the desktop or mobile route based on the request’s user agent. |
| **Browser persistence** | Window positions and locale survive reloads. A recently completed boot can be skipped for 10 minutes. |
| **Portfolio configuration** | Edit identity and metadata in `owner.ts` and section content, links and locales in `portfolio.ts`. |
| **Install and share** | Browser and home-screen icons, a generated manifest, social metadata, and a crawlable HTML summary for canvas content. |
| **Optional analytics** | Google Analytics 4, Vercel Analytics and Vercel Speed Insights. |

## Tech Stack

| Layer | Technology |
| --- | --- |
| Application | Next.js 15, React 19, TypeScript |
| Desktop rendering | Canvas 2D, Three.js, GLSL |
| Styling | Tailwind CSS v4, Bootstrap Icons, VT323 |
| Deployment | Vercel or a Node.js environment |

## Getting Started

Use Node.js 20 or later and pnpm 10.

```bash
git clone https://github.com/OguzGurv2/RetroFolio.git
cd RetroFolio
pnpm install --frozen-lockfile
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). Go directly to `/d` for desktop or `/m` for mobile.

```bash
pnpm build
pnpm start
```

## Making It Your Own

### Step 1 — Set up the owner profile

Edit [owner.ts](src/app/_config/owner.ts) with your name, role, bio, site URL, language, SEO copy and contact links. `osName` defaults to your initials plus `-OS`. `loginUsername` is the cosmetic account name typed in the boot sequence. Leave `gaId` empty to keep Google Analytics off.

### Step 2 — Replace the artwork

| Surface | Files |
| --- | --- |
| Full brand artwork | [`public/retrofolio-logo.svg`](public/retrofolio-logo.svg) |
| Browser tabs | `public/favicon/favicon.svg`, the 16×16 and 32×32 PNGs, and both ICO files in `public/favicon/` and `src/app/` |
| iOS and Android | `public/favicon/apple-touch-icon.png` and the 192×192 and 512×512 PNGs referenced by the manifest |
| Social previews | [`public/social-preview.png`](public/social-preview.png) at 1200×630. Set `socialImage` in `owner.ts` if you use another path. |
| Desktop intro | 125 WebP files in `public/render/`, named `Sequence5_000.webp` through `Sequence5_124.webp`. |

If your intro uses a different filename pattern or frame count, edit the constants in [IntroSequence.tsx](src/app/%28desktop%29/_components/IntroSequence.tsx). The README cover and demo stills live in `docs/media/`.

### Step 3 — Add projects and sections

Edit the existing `about` window and the project entries in [portfolio.ts](src/app/_config/portfolio.ts). The [section library](src/app/_config/sections-library.ts) includes Projects, Skills, Contact, Experience, and Education. Add each window to `WINDOWS` and its item to `MOBILE_NAV_ITEMS` if it should appear in the mobile bar. Use a Bootstrap Icons class such as `bi-folder-fill` or an image URL under `public/`.

```ts
{
  subtitle: "My project",
  subtitleLink: "https://github.com/you/project",
  body: ["What I built and what it does.", "TypeScript · React"],
  liveDemoLink: "https://your-demo.example",
}
```

To enable Turkish, fill in `WINDOWS_TR` and `MOBILE_NAV_TR`, then set `AVAILABLE_LOCALES` to `["en", "tr"]`. The toggle appears automatically.

## Versioning

Set `version` in `owner.ts` for a manual version. Leaving it empty enables commit-count versioning in a configured deployment. Set `PORTFOLIO_REPO_OWNER`, `PORTFOLIO_REPO_NAME` and `PORTFOLIO_BASE_SHA`, and provide a repository-read token as `GITHUB_KEY`, `GITHUB_TOKEN` or `GH_TOKEN`. Vercel supplies `VERCEL_GIT_COMMIT_SHA`. For example, 42 commits since the base produce `v0.4.2`.

## Deploying to Vercel

1. Push your customised fork to GitHub.
2. Import the repository into Vercel and keep the detected Next.js preset.
3. Add the versioning variables if you use commit-count versioning, then deploy.

The preset is also declared in [vercel.json](vercel.json).

## Project Structure

```text
src/
├── middleware.ts           Routes requests by user agent
└── app/
    ├── _config/            Owner profile, portfolio content, and section templates
    ├── _i18n/              Locale switching and persistence
    ├── (desktop)/          Intro, boot sequence, window drawing, and CRT shader
    ├── (mobile)/           Splash screen, home grid, and section navigation
    ├── d/ and m/           Desktop and mobile entry points
    ├── layout.tsx          Metadata, icons, and crawlable portfolio HTML
    └── manifest.ts         Home-screen metadata and icon URLs
public/                     Brand assets, demo captures, fonts, and WebP intro frames
docs/media/                 README cover and reduced-motion stills
```

## Architecture Notes

### Desktop rendering

~~~mermaid
flowchart LR
    A[Window state and pointer events] --> B[Offscreen Canvas 2D]
    B --> C[Three.js CanvasTexture]
    C --> D[GLSL CRT shader]
    D --> E[Visible WebGL canvas]
~~~

The desktop draws windows on a 2D canvas and uploads it as a texture. A separate WebGL canvas applies the CRT shader. `layout.tsx` also exposes portfolio content as HTML for crawlers.

### Routing and persistence

Middleware rewrites `/` to `/m` for phone user agents and to `/d` for desktop browsers and iPads. The URL stays `/`. The desktop stores positions and focus order under a key derived from `OWNER.osName` and uses a 10-minute boot timestamp. Locale preference is stored separately under `og-locale`.

## Customising the Theme

Edit the desktop colour tokens in [`crt.ts`](src/app/%28desktop%29/_constants/crt.ts) and the mobile colours and keyframes in [`globals.css`](src/app/globals.css). The README cover and demos use still images when reduced motion is enabled.

## Changelog

<details>
<summary><strong>v1.1.1</strong> · Live demo links · 19 June 2026</summary>

- Added the optional `liveDemoLink` field for project sections.
- Desktop and mobile render a link underneath the project description.

</details>

<details>
<summary><strong>v1.1.0</strong> · Multi-language support · 18 June 2026</summary>

- Added a shared locale provider, browser persistence and an automatic language toggle for multi-locale profiles.
- Locale changes update the desktop windows, mobile navigation, intro hints and login text.

</details>

<details>
<summary><strong>v1.0.0</strong> · Initial release</summary>

- Shipped the CRT desktop, scroll-driven intro, simulated login and mobile layout.
- Added the configuration files, metadata and versioning support.

</details>

## Roadmap

- **v1.x** Improve desktop window animations.
- **v2.0** Add a second desktop skin inspired by 1990s operating systems, with an in-browser upgrade, era-specific icons and boot sequence, and a saved era preference.

## License

RetroFolio is available under the MIT License. [Read the license](LICENSE)
