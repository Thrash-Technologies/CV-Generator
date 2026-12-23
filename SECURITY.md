# Security Policy

## Supported versions

Only the latest release on [GitHub Releases](https://github.com/Thrash-Technologies/CV-Generator/releases/latest) gets security fixes. Please update before reporting.

| Version | Supported |
| --- | --- |
| Latest release | Yes |
| Older releases | No |

## Reporting a vulnerability

**Do not open a public issue for security problems.**

Report it privately by email to the maintainer, Muhammad Zaini, at [muhammadzaini1118@gmail.com](mailto:muhammadzaini1118@gmail.com). Put `[CV, Resume & Portfolio Generator security]` at the start of the subject.

Please include:

- what the problem is and what an attacker could do with it,
- the affected part, your browser and operating system, and the CV, Resume & Portfolio Generator version (the release tag, e.g. `v0.1.0+1`),
- steps to reproduce, or a proof of concept,
- any fix you have in mind.

You should get a first reply within 7 days. Once the issue is confirmed, a fix goes into the next release and the problem is described in its release notes, with credit to you unless you would rather stay anonymous.

## Security model

The web version runs in the browser. It loads nunjucks from a CDN and fonts from Google Fonts, and keeps the document in `localStorage`; the document itself is not uploaded. The command line version reads one JSON file and writes a PDF.

In scope: a JSON document that runs code when opened, and any request that sends the document to a server.

Not a vulnerability: links and image addresses that the author of a document put in it.
