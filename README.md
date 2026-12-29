# andrekurnia.com

Source code for the personal portfolio of **Andre Kurnia** — Data & AI Solution Architect based in Jakarta, Indonesia.

**Live:** [andrekurnia.com](https://andrekurnia.com/)

The site is a single-page, zero-dependency static build — hand-written HTML, CSS and JavaScript with no framework, no bundler and no build step. It opens with a scroll-driven phrase sequence, then hands off to a dashboard covering who Andre is, what he does, where he has worked, the stack he works with, proof of work and how to get in touch.

## Features

- **No dependencies, no build** — three files (`index.html`, `styles.css`, `app.js`) plus static assets
- **WebGL intro** — scroll-driven phrase stage with a flat CSS fallback when WebGL is unavailable or `prefers-reduced-motion: reduce` is set
- **Skip intro** — a visible link jumps straight to the dashboard; `#d-…` section links open it directly
- **Light / dark theme** — follows the OS preference by default; the toggle persists in `localStorage` (`ak-theme`)
- **Custom caret cursor** on pointer devices
- **Self-hosted fonts** — Montserrat (variable) and IBM Plex Mono, both under the SIL Open Font License (see `fonts/OFL-*.txt`)
- **Overlay dialogs** — organizations & volunteering, earlier chapters, and recommendations open in focused, keyboard-accessible modals
- **Selected work** — four case studies (smart building, enterprise AI platform, solar-energy cloud, virtual expo), each with key numbers, stack and public reference links
- **Downloadable CV** — `assets/Andre-Kurnia-CV.pdf` is the public web copy of the CV (work email only, no phone number); the master CV is kept outside the repository
- **Responsive** — desktop, tablet and mobile layouts
- **404 page** — branded `404.html` (self-contained, `noindex, follow`) served by GitHub Pages for unknown paths, with root-relative asset paths throughout
- **SEO ready** — canonical URL, Open Graph / Twitter cards, JSON-LD (`Person`, `WebSite`, `ProfilePage`, `ProfessionalService`), `robots.txt` (search + AI answer engines allowed; training-only crawlers blocked), `sitemap.xml`

## Repository layout

```
.
├── index.html                  # markup, metadata, JSON-LD
├── styles.css                  # design tokens, themes, layouts, motion
├── app.js                      # intro stage, dashboard motion, theme, dialogs
├── 404.html                    # self-contained not-found page (noindex)
├── .nojekyll                   # serve .well-known verbatim (no Jekyll build)
├── .well-known/
│   └── security.txt            # RFC 9116 security contact
├── assets/
│   ├── og-card.jpg             # social share card (1200x630)
│   ├── Andre-Kurnia-CV.pdf     # downloadable CV (redacted web copy)
│   └── logos/                  # company logos, light/dark variants
├── fonts/                      # self-hosted woff2 files + OFL license texts
├── robots.txt
├── sitemap.xml
├── LICENSE
└── README.md
```

`dist/` in a local working copy is only a mirror of `index.html`, `styles.css` and `app.js`; it is not tracked in this repository.

## Page structure

The dashboard is one page with anchored sections:

| Section      | Anchor        | Contents                                             |
| ------------ | ------------- | ---------------------------------------------------- |
| Overview     | `#d-overview` | Positioning, key numbers, availability               |
| Expertise    | `#d-expertise`| AI use cases, cloud architecture, delivery practice  |
| Experience   | `#d-experience` | Roles at EasternStack.AI, Indo Internet, Logicalis, Xurya Daya, Adira Finance, plus an "Earlier chapters" dialog |
| Selected work| `#d-work`     | Case studies with key numbers, stack and public references   |
| Stack        | `#d-stack`    | Clouds, platforms and tooling                        |
| Proof        | `#d-proof`    | Certifications, speaking, writing, recommendations, organizations dialog |
| Contact      | `#d-contact`  | Email, LinkedIn, GitHub, speaking links              |

## Local preview

No build or install step is needed, but serve the folder with any static server — asset paths are root-relative, so opening `index.html` directly via `file://` will not load CSS, JS or fonts:

```sh
python -m http.server 8080
# then open http://localhost:8080
```

## Editing guide

- **Intro phrases and greetings** — the `PHRASES` and `GREETINGS` arrays at the top of `app.js`
- **Dashboard copy** — the sections inside `index.html`
- **Colors, type and spacing** — CSS custom properties at the top of `styles.css` (`:root` for light, `[data-theme="dark"]` for dark)
- **Metadata and structured data** — the `<head>` of `index.html`; keep `sitemap.xml` and `robots.txt` in sync when URLs change
- **404 page** — `404.html` is self-contained (inline CSS/JS, `/fonts/...` root paths) and stays `noindex, follow`; keep its links root-relative
- **Security contact** — `.well-known/security.txt` is the RFC 9116 contact file; refresh `Expires` when it comes due and keep `.nojekyll` so the folder is served verbatim
- **Crawler policy** — `robots.txt` allows search + AI answer engines and blocks training-only crawlers; mirror any Cloudflare AI-bot setting to match
- **CV** — replace `assets/Andre-Kurnia-CV.pdf` with the redacted web copy only (no phone number or personal email); never commit the master CV

## Deployment

The site is hosted on **GitHub Pages** directly from the `main` branch (repository root). Any push to `main` triggers a new build; changes usually go live within about a minute, subject to CDN cache.

- The `CNAME` file pins the custom domain `www.andrekurnia.com` — do not edit or remove it
- The www host redirects to the apex domain `andrekurnia.com`

## License

- **Source code** (HTML, CSS, JavaScript) is released under the [MIT License](LICENSE) © 2026 Andre Kurnia.
- **Content and personal assets** — biography, copy, company logos, the OG share card and other personal imagery — remain © Andre Kurnia, all rights reserved. They are not covered by the MIT License and may not be reused or republished as your own.
- Third-party names and marks belong to their respective owners. Fonts are distributed under the SIL Open Font License (see `fonts/OFL-*.txt`).

## Contact

- Email: [hello@andrekurnia.com](mailto:hello@andrekurnia.com)
- LinkedIn: [linkedin.com/in/drekurnia](https://www.linkedin.com/in/drekurnia/)
- GitHub: [github.com/andrekurnia](https://github.com/andrekurnia)
