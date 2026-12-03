# AGENTS.md

CV, resume, and portfolio generator: JSON → Jinja2 HTML → PDF (CLI), plus a serverless web version rendering the respective template in the browser.

## Commands

```bash
source venv/bin/activate            # venv exists (Python 3.14); pip install -r requirements.txt
playwright install chromium         # once — required by generate.py

python generate.py data/example.json              # -> output/example.pdf (deletes intermediate HTML)
python generate.py data/example.json --html       # keep the .html next to the PDF
python generate.py data/example-resume.json       # resume layout selected by layout: "resume"
python generate.py data/example-portfolio.json    # portfolio layout selected by layout: "portfolio"

python -m http.server 8000           # web version; must use a server, not file:// (fetches template + data)
```

No test suite, linter, or CI exists. Verify changes by running the CLI once and loading the web version.

## Hard constraints

- **All templates are rendered by two engines**: Jinja2 (CLI) and nunjucks (browser, via CDN). Only syntax valid in *both* works — standard tags (`for`/`if`/`elif`, `loop.first`), filters like `| default(...)`, and common filters like `join`. No Jinja extensions, custom filters, or nunjucks-only features.
- **Theme defaults are mirrored**: `generate.py` and `app.js` both define `DEFAULT_THEME` and portfolio-specific light theme overrides. Keep both sides in sync when changing theme defaults. All theme keys are optional and merge over the selected layout defaults.
- **Adding a section `type` requires touching 4 places**: branch in `templates/cv.html.j2`; in `app.js` — `SECTION_TYPES`, `TYPE_LABEL`, `newSection()` (default shape), `sectionCard()` (form branch); table in `README.md`. Types today: `contact`, `paragraph`, `entries`, `groups`, `bullets`.
- **Form fields bind via `data-path`, not IDs**: inputs in `sectionCard()` carry `data-path="sections.N.entries.M.title"`; `wire()`'s delegated `input` listener routes them through `setPath()`. Structural add/remove buttons use `data-act` handled by a `switch` in `wire()` — a new action needs a case there. Static index.html controls *are* ID-coupled to `$("element-id")` calls; renaming one side silently breaks the other.
- **Fonts**: CLI needs DM Sans installed system-side (Playwright waits on `document.fonts.ready`); web injects a Google Fonts `<link>` at render time. Don't assume one path covers both.
- **Page-break rules live in template CSS** (`break-inside: avoid` on `.entry`, `.group`); that's what keeps entries from splitting across pages. Don't "fix" breaks in JS.

## Data & privacy (gitignore is load-bearing)

- `data/*.json` ignored **except** the public examples (`example.json`, `example-resume.json`, and `example-portfolio.json`) — personal CV/resume/portfolio data must never be committed. `output/` also ignored.
- `.nojekyll` must stay: GitHub Pages serves the repo root as-is, no build step. Deployment = push + Pages "Deploy from a branch" (`main`, `/ (root)`).
- Web version keeps data only in `localStorage` (`cv-generator-data`, `resume-generator-data`, and `portfolio-generator-data`); no network upload.

## Conventions

- Commit messages follow Conventional Commits (`feat:`, `docs(readme):`, `chore:`) — see `git log`.
- GPL-3.0-or-later: keep the copyright header comment in `generate.py`, `app.js`, `index.html`, template.
