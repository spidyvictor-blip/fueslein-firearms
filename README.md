# Fueslein Firearms: showcase site

The showcase website for **Fueslein Firearms** in Grand Haven, MI (Cerakote, laser engraving, stippling, slide work and custom builds). It is a static site: there's nothing to install or build. GitHub Pages serves it straight from this repo.

## What's where

| Path | What it is |
|---|---|
| `index.html` | The page: hero, the work, services, Finish Lab, process, about, FAQ, contact |
| `css/styles.css` | All styling, in numbered sections with a table of contents at the top |
| `js/site.js` | Hero photos, nav, gallery filters, service cards, project viewer, quote form |
| `js/build-story.js` | The "From bench to pickup" scroll section: a 1911 blueprint that comes apart and goes back together as you scroll |
| `js/finish-lab.js` | The 3D Finish Lab: colors, presets, lighting, rendering and the control panel |
| `js/lab-models.js` | The three guns (Glock-style, AR-15, 1911) written out as plain data |
| `data/projects.json` | The 96 gallery builds (titles, tags, photos) |
| `img/` | Hero photos (`img/hero`), project photos (`img/p`), site photos, the logo mark, `og.jpg` (the picture Facebook and texts show when the link is shared) and `touch-icon.png` (phone home-screen icon) |

## Common edits

- **Add or change a gallery build:** edit `data/projects.json` and put its photos in `img/p/`.
- **Change service text:** edit the `SERVICES` list near the top of `js/site.js`. `line` is the short headline on each service card; `text` and `cap` fill the detail sheet that opens when a card is tapped.
- **Change the hero slideshow:** edit `HERO_SLIDES` in `js/site.js`. Each slide needs `img/hero/<slug>-1280.jpg` and `-2400.jpg`.
- **Change a gun's shape in the Finish Lab:** every gun is a list of parts in `js/lab-models.js`, drawn as side outlines in millimetres. The notes at the top of that file explain the shape types and the `bevel` and `round` options. The 1911 there also draws the scroll-story blueprint.
- **Add a paint color to the Finish Lab:** add a line to `COLORS` in `js/finish-lab.js`.
- **Change the scroll story:** the six chapter texts are in `index.html` (section `process`). Part colors, how far each part moves and the labels are at the top of `js/build-story.js`.
- **Moving to the shop's own domain:** search the repo for `spidyvictor-blip.github.io/fueslein-firearms` (link-preview tags and business details in `index.html`) and swap in the new address.

## Look and feel

Dark throughout: big, quiet type on black, photos in rounded frames, and soft pill-shaped buttons. Orange is kept for buttons and links only. Colors, fonts and corner radii are set once in the tokens at the top of `css/styles.css`.

## Preview locally

The page loads its data with JavaScript, so open it through a small web server instead of double-clicking the file:

```
python3 -m http.server
```

Then visit http://localhost:8000.

## Notes

- The Finish Lab loads three.js 0.160 and three-bvh-csg from the jsDelivr CDN, so it needs an internet connection.
- The quote form doesn't send anything by itself. It writes the request out so the visitor can email it to the shop. Draft answers stay in the visitor's own browser.
- Colors in the 3D lab are close approximations of Cerakote H-Series, not exact matches.
