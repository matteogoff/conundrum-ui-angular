# Conundrum docs website

Builds the notes in `docs/` into a static website and deploys it to an Azure Static Web App.

```bash
cd docs/site
npm ci
npm run build          # writes dist/; open dist/index.html in a browser
```

- **Pages** are listed in `build.mjs` (`pages`), in navigation order. To add one, add its file
  under `docs/` and an entry there. Markdown is rendered with the shared `template.html` and
  `site.css`. Standalone HTML pages (`copy: true`) are copied with a "back to docs" bar added.
- **Links** between notes work as written. Links to `.md` files become `.html`, heading anchors
  follow GitHub's rules, and links that leave `docs/` point at the file on GitHub.
- **Deploy:** [`.github/workflows/docs.yml`](../../.github/workflows/docs.yml) builds on every
  push to `main` that touches `docs/` and uploads `dist/`. It needs the repository secret
  `AZURE_STATIC_WEB_APPS_API_TOKEN_DOCS`. The optional variable `HOME_URL` adds an
  "All projects" link to every page.
- `staticwebapp.config.json` sets the 404 page and a few security headers.
