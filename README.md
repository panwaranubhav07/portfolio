# Anubhav Panwar — Portfolio

An animated, static portfolio for AI evaluation, software engineering and QA, legal AI, journalism, and video annotation. The homepage places the bio before projects. The central project catalog generates the project index and each case study.

## Local preview

Use Node.js 20 or later. No packages are required.

```sh
node src/build.mjs
python -m http.server 8641 --directory dist
```

Open <http://localhost:8641/> and <http://localhost:8641/work/>. Netlify runs the same build and publishes `dist/` using `netlify.toml`.

## Update the website

- Edit bio, experience, and page copy in `src/site.mjs`.
- Edit colors, layout, and transitions in `public/assets/site.css`. The animated star field is built with CSS, inspired by [Astro Sphere](https://astro-sphere-demo.vercel.app/).
- Add a project once in `src/projects.json`. Use a stable unique slug, supported status, short summary, problem, approach, outcome, scope, tags, and verified HTTPS links. Set `featured` for a homepage feature. An optional image needs a file in `public/assets/`, alt text, dimensions, and a caption.
- Rebuild and open the homepage, `/work/`, and the new `/work/<slug>/` page. Test direct links unauthenticated. Keep private repositories out of the public catalog.

Motion respects the system setting and can be paused from the homepage. The site renders its bio, projects, and navigation as static HTML.

The project images come from the public [Returns & Refunds Lab evidence](https://github.com/panwaranubhav07/returns-refunds-qa-lab/tree/main/evidence) and [GenAI Security Lab screenshots](https://github.com/panwaranubhav07/genai-security-lab/tree/main/docs/screenshots). Inter and Space Grotesk are distributed with their respective OFL notices in `public/assets/`.
