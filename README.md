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
| Interactive Night stars on the homepage | `public/assets/sky.js` |
| Hero Earth: canvas renderer, drag, keyboard and Auto preview | `public/assets/globe.js` |
| Earth textures (`earth.jpg`, `earth-lights.jpg`) | regenerate with `node tools/earth/make-earth.mjs`, then render the two SVGs at 2048 x 1024 to JPEG |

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
