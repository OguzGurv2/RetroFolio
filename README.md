<div align="center">

<img src="docs/media/logo.svg" width="520" alt="RetroFolio">

**A developer portfolio inside a 1997 bedroom.**
Scroll towards the desk, boot the computer, and your projects load from cassettes.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/media/room.webp">
  <img src="docs/media/tour.webp" width="800" alt="Scrolling through the room: the computer boots, cassettes go into the deck, VHS tapes list the skills, and evening falls">
</picture>

[Live example](https://www.oguzgur.com) · [Quick start](#quick-start) · [Make it yours](#make-it-yours) · [Changelog](#changelog)

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/OguzGurv2/RetroFolio)

</div>

## What you get

- **One continuous scene.** Scrolling moves the camera and the time of day, from morning sun to evening lamp light.
- **A computer that works.** Your content is drawn on its screen, with windows to drag and links to click.
- **Projects on cassettes, skills on VHS tapes.** Labels are printed from your text.
- **Things to touch.** The desk lamp, the lava lamp and a boombox with four lo-fi tracks.
- **Phones too.** The same room with larger text, one swipe per stop, and a look around by turning the phone.
- **Readable without 3D.** All content is also plain HTML, for search engines, screen readers, old browsers and visitors who prefer less motion.
- **Any number of languages.** English is on, Turkish is included as an example.
- **No database, no CMS, no keys.** You edit three files.

| On the screen | On the shelf |
| --- | --- |
| ![A project on the computer's screen](docs/media/project.webp) | ![Skills printed on VHS tapes](docs/media/shelf.webp) |
| **In the evening** | **Up close** |
| ![The room in the evening](docs/media/evening.webp) | ![The computer's desktop](docs/media/computer.webp) |

<div align="center"><img src="docs/media/phone.webp" width="620" alt="The room, a project and the skills on a phone"></div>

## Quick start

You need [Node.js](https://nodejs.org) 20 or newer and [pnpm](https://pnpm.io) 10.

```bash
git clone https://github.com/OguzGurv2/RetroFolio.git my-portfolio
cd my-portfolio
pnpm install
pnpm dev
```

Open http://localhost:3000.

## Make it yours

Everything you need to change is in [`src/app/_config`](src/app/_config). Each field has a comment.

| File | What it holds |
| --- | --- |
| [`owner.ts`](src/app/_config/owner.ts) | Name, job title, links, site address, search and link preview texts, analytics ID |
| [`portfolio.ts`](src/app/_config/portfolio.ts) | Introduction, about, projects, skills, languages |
| [`room.ts`](src/app/_config/room.ts) | Lettering on the computer, tape colours, poster, music |

Then replace these images:

| File | Size | Used for |
| --- | --- | --- |
| `public/room/poster.webp` | about 1000 × 1300 | The framed print on the wall |
| `public/social-preview.jpg` | 1200 × 630 | Link previews |
| `public/icons/*`, `src/app/favicon.ico` | same as now | Browser tab and home screen |

### Projects

```ts
{
  name: "My Shop",
  year: "2026",
  text: "What it is and who it is for, in a sentence or two.",
  stack: "Next.js · Stripe",
  code: "https://github.com/me/shop",
  demo: "https://shop.example.com",
  cover: "/covers/shop.png",
}
```

- The first four projects get a cassette. With one, two or three the story gets shorter. Any beyond four appear in the text view.
- `cover` is an image in `/public`, or one of the built-in moving ones: `computer`, `pipeline`, `house`, `timer`.
- One to seven skills get a labelled tape. The rest of the stack stays blank.

### Languages

The first entry of `PORTFOLIO` in `portfolio.ts` is the default. To switch Turkish on, write `{ en, tr }`. A language button appears by itself.

For another language, copy the `en` block in [`_i18n/ui.ts`](src/app/_i18n/ui.ts), translate it, and add a matching block to `portfolio.ts`. The pixel font covers Latin letters only.

### Music

Put your files in `public/music` and list them in `room.ts`. An empty list leaves the boombox silent. Nothing plays until a visitor clicks it. Only use music you are allowed to publish.

### The room itself

The models and the baked light come from scripts in [`tools/room`](tools/room). Rebuilding them takes Blender's Python module and about an hour. You do not need this to change any text or picture.

## Publish

Use the Vercel button above, or import your repository on [vercel.com](https://vercel.com/new). No settings are needed. Set `siteUrl` in `owner.ts` to your real address first.

Any other host that runs Next.js works with `pnpm build` and `pnpm start`. Vercel Analytics and Speed Insights load only on Vercel. Google Analytics loads only if you fill in `gaId`; check whether you then need a cookie notice.

## How it works

```
src/app
├── _config/       your content
├── _i18n/         interface texts
├── _components/   the page: menu bar, windows, text view, radio
└── _room/         the 3D room
    ├── open.ts    page side: starts the worker, forwards scroll and pointer
    ├── worker.ts  engine side
    ├── index.ts   scene, lights, interaction, drawing
    ├── story.ts   camera path for every scroll position
    ├── os.ts      the computer's screen
    └── art.ts     labels, poster, clock, lettering
```

- Built with Next.js, React, Three.js and postprocessing.
- The room renders in a Web Worker, so the page stays responsive. Browsers without support for that render it on the page.
- Picture quality lowers itself on slower graphics cards.
- Without WebGL 2, or with reduced motion switched on, visitors get the text view.

## Changelog

**v2.0.2**: turning the phone moves the view more slowly and less far, visitors who already allowed it are not asked again, and a tap stirs the lava lamp.

**v2.0.1**: better on phones. Larger text on the computer, one swipe per stop, the cassettes seen from above, a look around by turning the phone, and no more black flashes when the browser's bars slide.

**v2.0.0**: a new site. The CRT desktop became a full 3D room, content moved to three config files, and Tailwind CSS was removed.

Version 2 shares no files with version 1. To move, start from a fresh copy and carry your texts into `src/app/_config`. Version 1 stays available under the tag [`v1.1.1`](https://github.com/OguzGurv2/RetroFolio/tree/v1.1.1).

<details>
<summary>Version 1</summary>

- **v1.1.1** (19 June 2026): live demo links for projects.
- **v1.1.0** (18 June 2026): more than one language.
- **v1.0.0**: CRT desktop, scroll intro, simulated login, mobile layout.

</details>

## Licence

Code, models, pictures and scripts: [MIT](LICENSE). Use it for your own site, keep the licence file. A link back is welcome, not required.

- Font: [VT323](https://fonts.google.com/specimen/VT323), [SIL Open Font License 1.1](public/fonts/OFL.txt)
- Music: [HoliznaCC0](https://freemusicarchive.org/music/holiznacc0/), CC0 1.0
