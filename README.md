<div align="left">

# CV, Resume & Portfolio Generator

**Turn JSON data into a dark-themed, gold-accented A4 CV, resume, or portfolio.**

![Python](https://img.shields.io/badge/Python-fed001?style=for-the-badge&logo=python&logoColor=1a1a00)
![Jinja2](https://img.shields.io/badge/Jinja2-2d2d2d?style=for-the-badge&logo=jinja&logoColor=fed001)
![Playwright](https://img.shields.io/badge/Playwright-fed001?style=for-the-badge&logo=playwright&logoColor=1a1a00)
![Output](https://img.shields.io/badge/Output-PDF%20A4-2d2d2d?style=for-the-badge&color=fed001)
![Theme](https://img.shields.io/badge/Theme-Dark%20%26%20Gold-fed001?style=for-the-badge&color=1a1a00)
![License](https://img.shields.io/badge/License-GPLv3-2d2d2d?style=for-the-badge&logo=gnu&logoColor=fed001)
![Made with](https://img.shields.io/badge/Made%20with-Claude%20Code-fed001?style=for-the-badge&logo=anthropic&logoColor=1a1a00)

</div>

## Preview

<p align="center">
  <img src="docs/preview-1.png" width="48%" alt="Page 1 preview">
  <img src="docs/preview-2.png" width="48%" alt="Page 2 preview">
</p>

> Screenshots generated from `data/example.json` (fictional data).

## Features

- **Three document layouts**: build a flexible CV, structured resume, or project-focused portfolio.
- **Alternating portfolio pages**: project descriptions, images, demos, downloads, and source links use a two-column layout.
- **Data separated from design**: content lives in JSON, presentation lives in its template.
- **Real text**: the generated PDF can be selected/copied and is ATS-friendly — not an image.
- **Active links** for email, GitHub, portfolio, and more.
- **Smart page breaks**: a single entry is never split across pages.
- **Themeable** (colors, font, size) directly from JSON.

## Installation

```bash
git clone https://github.com/Thrash-Technologies/CV-Generator
cd CV-Generator

python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt
playwright install chromium
```

The default font is [DM Sans](https://fonts.google.com/specimen/DM+Sans). Install it on your system or change `theme.font`.

## Usage

```bash
# 1. Copy the sample data, then fill it in with your own
cp data/example.json data/my-cv.json
cp data/example-resume.json data/my-resume.json
cp data/example-portfolio.json data/my-portfolio.json

# 2. Generate
python generate.py data/my-cv.json              # -> output/my-cv.pdf
python generate.py data/my-cv.json -o cv.pdf    # specify output path
python generate.py data/my-cv.json --html       # also keep the HTML file
python generate.py data/my-resume.json          # layout selected by its "layout": "resume"
python generate.py data/my-portfolio.json       # layout selected by its "layout": "portfolio"
```

Resume JSON uses a profile and dedicated content arrays (`experience`, `projects`,
`education`, and grouped `skills`). Start with `data/example-resume.json`; the existing
`data/example.json` and CV format remain unchanged. Documents without `"layout": "resume"`
continue to use the original CV template.

Portfolio JSON uses `title` and an ordered `projects` array. Each project can provide a
`title`, `subtitle`, `paragraphs`, optional `image`, and `demo`, `download`, or `github`
URLs. Projects alternate text/image sides to match the supplied portfolio design.
`data/example-portfolio.json` contains fictional placeholder projects and example.com
links; replace them with your own content. Portfolio images use a 16:9 frame to match
common project screenshots and avoid empty letterbox space. Project images are optional;
when omitted, the layout shows a neutral image placeholder. All layouts use the same
dark theme defaults unless a custom `theme` is supplied.

## Web version (GitHub Pages)

The repo doubles as a static website: `index.html` + `app.js` render each document's Jinja-compatible template **entirely in your browser** (via [nunjucks](https://mozilla.github.io/nunjucks/)) — no server, no upload.

- **CV, resume, and portfolio layouts** — switch document types; each has its own sample and local save
- **Live preview** — edits apply as you type
- **Undo and redo** — `Ctrl+Z` and `Ctrl+Shift+Z` (or the buttons) cover typing, deleted sections, theme, uploads and Reset, until you close the page
- **Theme editor** — colors, font, and base size via UI controls (writes to the JSON)
- **Save as PDF** — uses the browser print dialog (`Ctrl+Enter`) → *"Save as PDF"* (A4). Output is real selectable text, same as the CLI
- **Your data stays local** — autosaved to `localStorage`; upload/download JSON files as you like

### Deploy to GitHub Pages

1. Push the repo to GitHub.
2. **Settings → Pages → Build and deployment → Source: Deploy from a branch**.
3. Branch `main`, folder `/ (root)` → **Save**.
4. Site live at `https://<user>.github.io/<repo>/`.

No build step needed — GitHub Pages serves the files as-is.

### Run locally

```bash
python -m http.server 8000     # then open http://localhost:8000
```

> Needs a local server (not `file://`) because the template and example data are fetched at runtime.

## Data structure

The CV layout uses sections in the order of the `sections` array:

| Type | Content | Fields |
|---|---|---|
| `contact` | Two-column contact info | `columns` → `[{label, value, url?}]` |
| `paragraph` | Paragraph (About Me) | `text` |
| `entries` | Experience, projects, education | `entries` → `[{title, date?, role?, bullets?}]` |
| `groups` | Grouped skills | `groups` → `[{name, text}]` |
| `bullets` | List of points (Achievements) | `items` → `["...", "..."]` |

Example section:

```json
{
  "title": "Experience",
  "type": "entries",
  "entries": [
    {
      "title": "Company Name",
      "date": "Jan 2025 — Present",
      "role": "Job Title",
      "bullets": ["First achievement", "Second achievement"]
    }
  ]
}
```

The resume layout uses a separate top-level shape:

| Key | Content | Fields |
|---|---|---|
| `layout` | Selects resume rendering | `"resume"` |
| `profile` | Name, role, and contact details | `name`, `role`, `email`, `phone`, `location`, `website`, `linkedin`, `github` |
| `summary` | Professional profile | String |
| `skills` | Grouped skills | `[{category, items: ["..."]}]` |
| `experience` | Work history | `[{company, role?, location?, date?, bullets?}]` |
| `projects` | Selected projects | `[{name, role?, date?, bullets?}]` |
| `education` | Education history | `[{school, degree?, date?, details?}]` |

Use `data/example-resume.json` as a complete resume example. The portfolio layout uses:

| Key | Content | Fields |
|---|---|---|
| `layout` | Selects portfolio rendering | `"portfolio"` |
| `title` | Centered page heading | String |
| `projects` | Ordered portfolio entries | `[{title, subtitle?, paragraphs: ["..."], image?, demo?, download?, github?}]` |

All document types accept the same optional `theme` object.

## Theme

```json
"theme": {
  "bg": "#2d2d2d",
  "text": "#d9d9d9",
  "heading": "#fafafa",
  "accent": "#fed001",
  "font": "DM Sans",
  "base_size": 12.6
}
```

All keys are optional. Edit the corresponding file in `templates/` to change a layout.

## Project structure

```
cv-generator/
├── index.html               # web app UI (GitHub Pages entry point)
├── history.js               # undo history
├── app.js                   # client-side renderer (nunjucks + preview + print)
├── generate.py              # JSON -> HTML -> PDF (CLI)
├── templates/cv.html.j2     # CV presentation (shared by CLI & web)
├── templates/resume.html.j2 # resume presentation (shared by CLI & web)
├── templates/portfolio.html.j2 # portfolio presentation (shared by CLI & web)
├── data/
│   ├── example.json         # CV sample data
│   ├── example-resume.json  # resume sample data
│   └── example-portfolio.json # portfolio sample data
├── docs/                    # screenshots for README
├── requirements.txt
├── LICENSE                  # GPL-3.0
├── .nojekyll                # disable Jekyll processing on GitHub Pages
└── .gitignore
```

## License

Released under the [GNU General Public License v3.0 or later](LICENSE).
Copyright (C) 2026 Muhammad Zaini.

You are free to use, modify, and share this project, provided that:

- **Attribution is retained**: the copyright notice and license must remain in the source files, and changes must be marked.
- **It stays open source**: modified versions you distribute must also be GPL-licensed and have their source code available.

The CV (PDF) you produce with this tool is entirely yours and is not covered by this license.

## Privacy

`.gitignore` already excludes `data/*.json` (except the public sample files) and `output/`, so personal data and generated PDFs are never committed. Local libraries (`venv/`, `node_modules/`, `__pycache__/`, etc.) are also ignored.

The web version never sends your data anywhere: everything runs client-side, and your CV JSON is stored only in your browser's `localStorage` (clear it with the **Reset** button).

## Connect

[![Portfolio](https://img.shields.io/badge/Portfolio-fed001?style=for-the-badge&logo=google-chrome&logoColor=1a1a00)](https://zaini-portofolio.vercel.app/)
[![Itch.io](https://img.shields.io/badge/ITCH.IO-2d2d2d?style=for-the-badge&logo=itch.io&logoColor=fed001)](https://lordzaini.itch.io/)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-fed001?style=for-the-badge&logo=data:image/svg+xml;base64,PHN2ZyByb2xlPSJpbWciIHZpZXdCb3g9IjAgMCAyNCAyNCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48dGl0bGU+TGlua2VkSW48L3RpdGxlPjxwYXRoIGZpbGw9IiMxYTFhMDAiIGQ9Ik0yMC40NDcgMjAuNDUyaC0zLjU1NHYtNS41NjljMC0xLjMyOC0uMDI3LTMuMDM3LTEuODUyLTMuMDM3LTEuODUzIDAtMi4xMzYgMS40NDUtMi4xMzYgMi45Mzl2NS42NjdIOS4zNTFWOWgzLjQxNHYxLjU2MWguMDQ2Yy40NzctLjkgMS42MzctMS44NSAzLjM3LTEuODUgMy42MDEgMCA0LjI2NyAyLjM3IDQuMjY3IDUuNDU1djYuMjg2ek01LjMzNyA3LjQzM2EyLjA2MiAyLjA2MiAwIDAgMS0yLjA2My0yLjA2NSAyLjA2NCAyLjA2NCAwIDEgMSAyLjA2MyAyLjA2NXptMS43ODIgMTMuMDE5SDMuNTU1VjloMy41NjR2MTEuNDUyek0yMi4yMjUgMEgxLjc3MUMuNzkyIDAgMCAuNzc0IDAgMS43MjlWMjIuMjdjMCAuOTU1Ljc5MiAxLjczIDEuNzcxIDEuNzNoMjAuNDUxQzIzLjIgMjQgMjQgMjMuMjI1IDI0IDIyLjI3VjEuNzI5QzI0IC43NzQgMjMuMiAwIDIyLjIyMiAwaC4wMDN6Ii8+PC9zdmc+&logoColor=1a1a00)](https://www.linkedin.com/in/muhammad-zaini-a8582b306)
[![YouTube](https://img.shields.io/badge/YouTube-1a1a00?style=for-the-badge&logo=youtube&logoColor=fed001)](https://www.youtube.com/@ZenSlafuraga)
[![Instagram](https://img.shields.io/badge/Instagram-fed001?style=for-the-badge&logo=instagram&logoColor=2d2d2d)](https://www.instagram.com/muhammad_zaini2404/)
[![Email](https://img.shields.io/badge/Email-2d2d2d?style=for-the-badge&logo=gmail&logoColor=fed001)](mailto:muhammadzaini1118@gmail.com)
