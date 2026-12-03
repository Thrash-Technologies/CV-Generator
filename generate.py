#!/usr/bin/env python3
# CV Generator
# Copyright (C) 2026 Muhammad Zaini
#
# This program is free software: you can redistribute it and/or modify it under
# the terms of the GNU General Public License as published by the Free Software
# Foundation, either version 3 of the License, or (at your option) any later
# version. This program is distributed WITHOUT ANY WARRANTY. See the LICENSE file.
"""CV, resume, and portfolio generator: JSON data -> HTML (Jinja2) -> A4 PDF.

Usage:
  python generate.py data/zaini.json                 # -> output/zaini.pdf
  python generate.py data/resume.json               # layout selected by JSON
  python generate.py data/portfolio.json            # portfolio layout selected by JSON
  python generate.py data/zaini.json -o cv.pdf --html
"""
import argparse, json, sys
from pathlib import Path
from jinja2 import Environment, FileSystemLoader, select_autoescape

ROOT = Path(__file__).parent
DEFAULT_THEME = {"bg": "#2d2d2d", "text": "#d9d9d9", "heading": "#fafafa",
                 "accent": "#fed001", "font": "DM Sans", "base_size": 12.6}
PORTFOLIO_THEME = {"bg": "#ffffff", "text": "#333333", "heading": "#222222",
                   "accent": "#d0a900"}


def render_html(data: dict, template: str | None = None) -> str:
    data = dict(data)
    if template is None:
        templates = {"resume": "resume.html.j2", "portfolio": "portfolio.html.j2"}
        template = templates.get(data.get("layout"), "cv.html.j2")
    theme_defaults = {**DEFAULT_THEME}
    if data.get("layout") == "portfolio":
        theme_defaults.update(PORTFOLIO_THEME)
    data["theme"] = {**theme_defaults, **data.get("theme", {})}
    data.setdefault("meta", {})
    env = Environment(loader=FileSystemLoader(ROOT / "templates"),
                      autoescape=select_autoescape(["html", "j2"]))
    return env.get_template(template).render(**data)


def html_to_pdf(html_path: Path, pdf_path: Path, title: str, author: str):
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page()
        page.goto(html_path.resolve().as_uri())
        page.wait_for_load_state("networkidle")
        page.evaluate("document.fonts.ready")
        page.pdf(path=str(pdf_path), prefer_css_page_size=True, print_background=True)
        browser.close()
    try:  # set metadata if pypdf is available
        from pypdf import PdfReader, PdfWriter
        w = PdfWriter(clone_from=PdfReader(pdf_path))
        w.add_metadata({"/Title": title, "/Author": author})
        with open(pdf_path, "wb") as f:
            w.write(f)
    except ImportError:
        pass


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("data", type=Path, help="JSON file containing CV, resume, or portfolio data")
    ap.add_argument("-o", "--out", type=Path, help="output PDF path (default: output/<name>.pdf)")
    ap.add_argument("--html", action="store_true", help="also keep the HTML file")
    a = ap.parse_args()

    data = json.loads(a.data.read_text(encoding="utf-8"))
    out = a.out or ROOT / "output" / f"{a.data.stem}.pdf"
    out.parent.mkdir(parents=True, exist_ok=True)
    html_path = out.with_suffix(".html")
    html_path.write_text(render_html(data), encoding="utf-8")
    meta = data.get("meta", {})
    html_to_pdf(html_path, out, meta.get("title", "Resume"), meta.get("author", ""))
    if not a.html:
        html_path.unlink()
    print(f"OK -> {out}")


if __name__ == "__main__":
    sys.exit(main())
