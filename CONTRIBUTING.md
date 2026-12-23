# Contributing to CV, Resume & Portfolio Generator

Thanks for helping! Bug reports, ideas and pull requests are all welcome. Please follow the [Code of Conduct](CODE_OF_CONDUCT.md). Report security problems privately as described in [SECURITY.md](SECURITY.md), not in public issues.

## Reporting bugs and ideas

Open an [issue](https://github.com/Thrash-Technologies/CV-Generator/issues) and include:

- the CV, Resume & Portfolio Generator version (the release tag, e.g. `v0.1.0+1`),
- the browser and its version, and the operating system,
- what you did, what you expected, and what happened,
- a screenshot or the error text, if there is one.

## Project layout

| Path | Content |
|---|---|
| `index.html`, `app.js` | Web version (nunjucks) |
| `history.js` | Undo history, the same file in CV Generator and README Generator |
| `generate.py` | Command line version (Jinja2 and Playwright) |
| `templates/` | One template per layout, used by both versions |
| `data/` | Public example documents |

## Development setup

Web version: `python3 -m http.server 8000`, then open <http://localhost:8000>.

Command line version:

```bash
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
playwright install chromium
python generate.py data/example.json
```

## Guidelines

- Templates must work in both Jinja2 and nunjucks. Use only syntax that both support.
- Keep `DEFAULT_THEME` the same in `app.js` and `generate.py`.
- Never commit personal data. Only the example files in `data/` are tracked.
- Check all three layouts (CV, resume, portfolio) in the web version and on the command line.

## Pull requests

Every change starts with an issue (bugs included), and every issue and pull request gets labels: a type, a platform/scope and an area.

1. Fork the repository and create a branch from `main` (for example `feat/zip-extract`).
2. Make focused commits with clear messages in the imperative mood ("Add ZIP extract").
3. Bump the version with `scripts/version.py` (`set X.Y.0` for the first PR of a milestone, otherwise `bump build`; `bump patch` for a fix to a released version), run `python3 scripts/version.py check`, test the parts you touched in a browser, and describe how you tested it in the pull request.
4. Open the pull request against `main` with labels, the milestone and `Closes #n`.

## License

By contributing, you agree that your contributions are licensed under the [GNU General Public License v3.0 or later](LICENSE).
