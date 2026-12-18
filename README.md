# Fueslein Firearms: showcase site

The showcase website for **Fueslein Firearms** in Grand Haven, MI (Cerakote, laser engraving, stippling, slide work and custom builds). It is a static site: there's nothing to install or build. GitHub Pages serves it straight from this repo.

## What's where

| Path | What it is |
|---|---|
| `index.html` | The page: hero, the work, services, Finish Lab, process, about, FAQ, contact |
| `css/styles.css` | All styling, in numbered sections with a table of contents at the top |
| `js/site.js` | Hero photos, nav, gallery filters, service cards, project viewer, quote form |
| `js/finish-lab.js` | The 3D Finish Lab: colors, presets, lighting, rendering and the control panel |
| `js/lab-models.js` | The three guns (Glock-style, AR-15, 1911) written out as plain data |
| `data/projects.json` | The 96 gallery builds (titles, tags, photos) |
| `img/` | Hero photos (`img/hero`), project photos (`img/p`), site photos and the logo mark |

## Common edits

- **Add or change a gallery build:** edit `data/projects.json` and put its photos in `img/p/`.
- **Change service text:** edit the `SERVICES` list near the top of `js/site.js`. `line` is the short headline on each service card; `text` and `cap` fill the detail sheet that opens when a card is tapped.
- **Change the hero slideshow:** edit `HERO_SLIDES` in `js/site.js`. Each slide needs `img/hero/<slug>-1280.jpg` and `-2400.jpg`.
- **Add a paint color to the Finish Lab:** add a line to `COLORS` in `js/finish-lab.js`.

## Look and feel

Big, quiet type and full-bleed photos, with sections that alternate black and light gray. Orange is kept for buttons and links only. Colors, fonts and corner radii are set once in the tokens at the top of `css/styles.css`.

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
