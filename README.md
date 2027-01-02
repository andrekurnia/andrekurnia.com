# andrekurnia.com

Source code for the personal portfolio of **Andre Kurnia**, a Data & AI Solution Architect based in Jakarta, Indonesia.

**Live:** [andrekurnia.com](https://andrekurnia.com/)

One static page in plain HTML and CSS, with no framework and no build step. It is readable without JavaScript, which is only used for the theme switch and the KubeLumen animation.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | All content, metadata and JSON-LD |
| `styles.css` | Styles, light and dark |
| `app.js` | Theme switch, stored in `localStorage` as `ak-theme` |
| `kl-beam.js` | Animation in the KubeLumen section |
| `404.html` | Not-found page (noindex) |
| `assets/` | CV, company logos, share image |
| `fonts/` | Montserrat, self-hosted, with its OFL license |
| `robots.txt`, `sitemap.xml`, `.well-known/security.txt` | Crawler rules, sitemap, security contact |

The inline theme script in `<head>` must stay exactly as it is, because the live Content-Security-Policy allows it by hash.

## Local preview

Paths are root-relative, so serve the folder instead of opening the file:

```sh
python -m http.server 8080
```

## Editing guide

- Metadata and structured data: the `<head>` of `index.html`; keep `sitemap.xml` and `robots.txt` in sync when URLs change
- Security contact: `.well-known/security.txt` is the RFC 9116 contact file; refresh `Expires` when it comes due and keep `.nojekyll` so the folder is served verbatim
- Crawler policy: `robots.txt` allows search + AI answer engines and blocks training-only crawlers; mirror any Cloudflare AI-bot setting to match
- CV: replace `assets/Andre-Kurnia-CV.pdf` with the redacted web copy only (no phone number or personal email); never commit the master CV

## Deployment

The site is hosted on **GitHub Pages** directly from the `main` branch (repository root). Any push to `main` triggers a new build; changes usually go live within about a minute, subject to CDN cache.

- The `CNAME` file pins the custom domain `www.andrekurnia.com`, do not edit or remove it
- The www host redirects to the apex domain `andrekurnia.com`

## License

- **Source code** (HTML, CSS, JavaScript) is released under the [MIT License](LICENSE) © 2026 Andre Kurnia.
- Content and personal assets: biography, copy, company logos, the OG share card and other personal imagery, remain © Andre Kurnia, all rights reserved. They are not covered by the MIT License and may not be reused or republished as your own.
- Third-party names and marks belong to their respective owners. Fonts are distributed under the SIL Open Font License (see `fonts/OFL-*.txt`).

## Contact

- Email: [hello@andrekurnia.com](mailto:hello@andrekurnia.com)
- LinkedIn: [linkedin.com/in/drekurnia](https://www.linkedin.com/in/drekurnia/)
- GitHub: [github.com/andrekurnia](https://github.com/andrekurnia)
