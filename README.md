<div align="center">

# 📄 CV Generator

**Turn a single JSON file into a dark-themed, gold-accented A4 PDF resume.**

![Python](https://img.shields.io/badge/Python-3.9%2B-3776AB?logo=python&logoColor=white)
![Jinja2](https://img.shields.io/badge/Jinja2-3.1-B41717?logo=jinja&logoColor=white)
![Playwright](https://img.shields.io/badge/Playwright-Chromium-2EAD33?logo=playwright&logoColor=white)
![Output](https://img.shields.io/badge/Output-PDF%20A4-FED001?labelColor=2d2d2d)
![Theme](https://img.shields.io/badge/Theme-Dark%20%26%20Gold-2d2d2d?labelColor=2d2d2d&color=FED001)
![License](https://img.shields.io/badge/License-GPLv3-blue?logo=gnu&logoColor=white)
![Made with](https://img.shields.io/badge/Made%20with-Claude%20Code-D97757?logo=anthropic&logoColor=white)

</div>

## Preview

<p align="center">
  <img src="docs/preview-1.png" width="48%" alt="Page 1 preview">
  <img src="docs/preview-2.png" width="48%" alt="Page 2 preview">
</p>

> Screenshots generated from `data/example.json` (fictional data).

## Features

- **Data separated from design**: CV content lives in JSON, presentation lives in the template.
- **Real text**: the generated PDF can be selected/copied and is ATS-friendly — not an image.
- **Active links** for email, GitHub, portfolio, and more.
- **Smart page breaks**: a single entry is never split across pages.
- **Themeable** (colors, font, size) directly from JSON.

## Installation

```bash
git clone https://github.com/muhammadzaini213/CV-Generator
cd cv-generator

python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt
playwright install chromium
```

The default font is [DM Sans](https://fonts.google.com/specimen/DM+Sans). Install it on your system or change `theme.font`.

## 🛠️ Usage

```bash
# 1. Copy the sample data, then fill it in with your own
cp data/example.json data/my-cv.json

# 2. Generate
python generate.py data/my-cv.json              # -> output/my-cv.pdf
python generate.py data/my-cv.json -o cv.pdf    # specify output path
python generate.py data/my-cv.json --html       # also keep the HTML file
```

## 🧩 Data structure

The order of sections in the CV follows the order of the `sections` array.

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

All keys are optional. To change the layout, edit `templates/cv.html.j2`.

## Project structure

```
cv-generator/
├── generate.py              # JSON -> HTML -> PDF
├── templates/cv.html.j2     # presentation template
├── data/
│   └── example.json         # sample data (fictional)
├── docs/                    # screenshots for README
├── requirements.txt
├── LICENSE                  # GPL-3.0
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

`.gitignore` already excludes `data/*.json` (except `example.json`) and `output/`, so personal data and generated PDFs are never committed. Local libraries (`venv/`, `node_modules/`, `__pycache__/`, etc.) are also ignored.
