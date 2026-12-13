# Anubhav Panwar — Portfolio

A static, animated portfolio for AI evaluation and software QA. One set of data files generates the homepage, the project index at `/work/`, and a case study at `/work/<slug>/` for each project.

## Local preview

Use Node.js 20 or later. No packages are required.

```sh
node src/serve.mjs
```

Open <http://localhost:8641/>. The server rebuilds `dist/` whenever a file in `src/` or `public/` changes. It also serves a local-only Editorial hero comparison at <http://localhost:8641/hero-options/>, which is never written to `dist/`.

For a one-off production build, run `node src/build.mjs`. Netlify runs the same command and publishes `dist/` (see `netlify.toml`).

## Update the content

| To change | Edit |
| --- | --- |
| Name, headline, about text, domains, skills, education, certifications, contact links | `src/profile.json` |
| Roles and study in My Journey | `src/journey.json` |
| Projects, featured case studies, evidence tables, screenshots | `src/projects.json` |
| Page structure | `src/site.mjs` |
| Colors, layout, motion (Day and Night theme tokens at the top) | `public/assets/site.css` |
| Day / Night / Auto switch | `public/assets/theme.js` and the inline script in `page()` in `src/site.mjs` |
| Live stars and pointer depth in the hero sky | `public/assets/sky.js` |
| Hero Earth: WebGL renderer, sunrise drag, keyboard and Auto preview | `public/assets/globe.js` |
| Earth, night-lights, cloud and Milky Way images | `python -I tools/earth/prepare-assets.py tools/sources public/assets` (see **Hero imagery** below) |
| Static Earth fallback (`earth-cap-*.webp`) | capture the renderer over black and white, then `python -I tools/earth/compose-fallback.py <captures> public/assets` |

**Add a project:** add one object to `src/projects.json` with a unique lowercase slug, a supported status, `summary`, `problem`, `outcome`, `scope`, `stack`, and `links` (HTTPS only). Non-featured projects need `approach`. Featured projects need `contribution`, `tested`, and `evidence`, and may add an `evidenceTable` and `images`. Each image needs a file in `public/assets/`, alt text, width, height, and a caption.

**Add a journey entry:** add `{ id, kind, organization, role, start, end, summary }` to `src/journey.json`. Dates use `YYYY` or `YYYY-MM`; `end` may be `"present"`. An optional `link` must point to an existing `/work/<slug>/` page.

The build checks every file and stops with a message that names the file, the record, and the field, for example:

```
Build failed: src/projects.json → project 11 (sample-qa-review).links[0].url: "http://example.com" must use https://
```

Rebuild, then open the homepage, `/work/`, and the new case study. Keep phone numbers, raw résumé files, and private client details out of the data files.

## Notes

- The star field is generated at build time from a fixed seed, so it renders without JavaScript. Motion follows the system reduced-motion setting and can be paused with the Pause motion control.
- The header switch flips between Day and Night; Auto (the default) uses the visitor's clock: Day from 06:00 to 17:59, Night from 18:00 to 05:59. The choice is stored separately from Pause motion, and without JavaScript the site follows the browser's light or dark preference. On desktop, Night stars near the pointer move aside and settle back; the animation loop stops whenever nothing is moving.
- The hero Earth is an original texture drawn from hand-made outlines in `tools/earth/` (not shipped), lit per pixel on a canvas. Drag it sideways, or focus it and use the arrow keys, to move between Night, Dawn and Day. With a manual theme the release saves the nearer theme; in Auto the drag is a preview that eases back to the local-time theme. If the canvas or an image fails, the CSS globe underneath stays in place. Work stops while the hero is off screen.
- Screenshots come from the public [Returns & Refunds QA Lab evidence](https://github.com/panwaranubhav07/returns-refunds-qa-lab/tree/main/evidence), the [GenAI Security Lab screenshots](https://github.com/panwaranubhav07/genai-security-lab/tree/main/docs/screenshots), and the live [AI Coding Agent Evaluation Dashboard](https://anubhav-coding-evaluation.streamlit.app/).
- The star field design is inspired by [Astro Sphere](https://github.com/markhorn-dev/astro-sphere) (MIT). Inter and Space Grotesk ship with their OFL notices in `public/assets/`.

## Hero imagery

The originals live in `tools/sources/` (ignored by git, not shipped). `tools/earth/prepare-assets.py` resizes and compresses them into `public/assets/`.

| Image | Source | Terms | Changes |
| --- | --- | --- | --- |
| Earth surface | NASA Earth Observatory, Blue Marble Next Generation, June 2004 (`world.topo.bathy.200406.3x5400x2700.jpg`), https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography-bathymetry/ | NASA imagery is generally free to use; credit NASA and do not imply endorsement (https://www.nasa.gov/nasa-brand-center/images-and-media/) | resized to 4096 and 2048 px WebP |
| City lights | NASA Earth Observatory, Black Marble 2016 (`BlackMarble_2016_01deg.jpg`), https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/ | as above | warm lights isolated from the blue base, normalised, 2048 px WebP |
| Milky Way | ESO/S. Brunier, eso0932a, https://www.eso.org/public/images/eso0932a/ | CC BY 4.0, credit "ESO/S. Brunier" (https://www.eso.org/public/copyright/) | rotated 18°, cropped, levels and colour adjusted, 2400 and 1280 px WebP |
| Clouds | generated by the script (seeded noise) | own work | — |

The credit line in the site footer covers these images.
