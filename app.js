// CV Generator Web — client-side renderer for GitHub Pages.
// Copyright (C) 2026 Muhammad Zaini. GPL-3.0-or-later. See LICENSE.
"use strict";

const TEMPLATE_URL = "templates/cv.html.j2";
const EXAMPLE_URL = "data/example.json";
const STORE_KEY = "cv-generator-data";
const A4_WIDTH_PX = 793; // A4 @ 96dpi (210mm)

const DEFAULT_THEME = {
  bg: "#2d2d2d",
  text: "#d9d9d9",
  heading: "#fafafa",
  accent: "#fed001",
  font: "DM Sans",
  base_size: 12.6,
};

const $ = (id) => document.getElementById(id);
const editor = $("editor");
const preview = $("preview");
const stage = $("stage");
const placeholder = $("placeholder");
const statusEl = $("status");

let templateSrc = "";
let data = null;          // parsed CV data (single source of truth)
let saveTimer = null;
let renderTimer = null;
let fontsReady = Promise.resolve();

/* ---------------- status ---------------- */

function setStatus(msg, kind = "info") {
  statusEl.textContent = msg;
  statusEl.className = kind;
}

/* ---------------- storage ---------------- */

function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(data));
    } catch (_) { /* storage full/blocked: preview still works */ }
  }, 300);
}

/* ---------------- rendering ---------------- */

function fontLink(font) {
  const fam = encodeURIComponent(font).replace(/%20/g, "+");
  return `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${fam}:wght@400;700&display=block">`;
}

function render() {
  if (!templateSrc || !data) return;

  const theme = { ...DEFAULT_THEME, ...(data.theme || {}) };
  const ctx = { ...data, theme, meta: data.meta || {} };

  let html;
  try {
    html = nunjucks.renderString(templateSrc, ctx);
  } catch (err) {
    setStatus(`Template error: ${err.message}`, "err");
    return;
  }

  // Load the chosen font from Google Fonts (works without system install).
  html = html.replace("</head>", `${fontLink(theme.font)}</head>`);

  fontsReady = new Promise((resolve) => {
    preview.onload = async () => {
      try {
        await preview.contentDocument.fonts.ready;
      } catch (_) { /* ignore */ }
      fitPreview();
      resolve();
    };
  });

  placeholder.hidden = true;
  stage.hidden = false;
  preview.srcdoc = html;
}

function fitPreview() {
  let doc;
  try {
    doc = preview.contentDocument;
  } catch (_) {
    return;
  }
  const h = Math.max(
    doc.body.scrollHeight,
    doc.documentElement.scrollHeight,
    doc.body.offsetHeight,
    doc.documentElement.offsetHeight
  );
  const wrap = $("preview-wrap");
  const avail = wrap.clientWidth - 48; // horizontal padding
  const scale = Math.min(1, avail / A4_WIDTH_PX);

  preview.style.transform = `scale(${scale})`;
  stage.style.width = `${A4_WIDTH_PX * scale}px`;
  stage.style.height = `${h * scale}px`;
}

/* ---------------- data flow ---------------- */

function syncEditor() {
  editor.value = JSON.stringify(data, null, 2);
}

function syncThemeInputs() {
  const theme = { ...DEFAULT_THEME, ...(data.theme || {}) };
  $("th-bg").value = theme.bg;
  $("th-text").value = theme.text;
  $("th-heading").value = theme.heading;
  $("th-accent").value = theme.accent;
  $("th-font").value = theme.font;
  $("th-size").value = theme.base_size;
}

function loadObject(obj, { save = true } = {}) {
  data = obj;
  syncEditor();
  syncThemeInputs();
  if (save) persist();
  render();
}

function applyEditor() {
  clearTimeout(renderTimer);
  renderTimer = setTimeout(() => {
    try {
      const obj = JSON.parse(editor.value);
      data = obj;
      syncThemeInputs();
      persist();
      render();
      setStatus("Preview updated.", "ok");
    } catch (err) {
      setStatus(`Invalid JSON — ${err.message} (showing last valid preview)`, "err");
    }
  }, 350);
}

/* ---------------- actions ---------------- */

async function loadExample() {
  try {
    const res = await fetch(EXAMPLE_URL, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    loadObject(await res.json());
    setStatus("Loaded example data. Replace it with your own.", "ok");
  } catch (err) {
    setStatus(`Failed to load example: ${err.message}`, "err");
  }
}

function downloadJson() {
  const blob = new Blob([JSON.stringify(data, null, 2) + "\n"], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "cv-data.json";
  a.click();
  URL.revokeObjectURL(url);
  setStatus("JSON downloaded.", "ok");
}

async function savePdf() {
  setStatus('In the print dialog choose "Save as PDF" (A4). Dark theme: enable "Background graphics".', "info");
  await fontsReady;
  try {
    preview.contentWindow.focus();
    preview.contentWindow.print();
  } catch (err) {
    setStatus(`Print failed: ${err.message}`, "err");
  }
}

/* ---------------- wiring ---------------- */

function wire() {
  // tabs
  document.querySelectorAll(".tabs button").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tabs button").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".pane").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      $(`pane-${btn.dataset.tab}`).classList.add("active");
    });
  });

  // JSON editor
  editor.addEventListener("input", applyEditor);

  // theme inputs -> data.theme -> JSON + preview
  document.querySelectorAll("[data-key]").forEach((input) => {
    const handler = () => {
      if (!data) return;
      const key = input.dataset.key;
      let value = input.value;
      if (key === "base_size") value = parseFloat(value) || DEFAULT_THEME.base_size;
      data.theme = { ...(data.theme || {}), [key]: value };
      editor.value = JSON.stringify(data, null, 2);
      persist();
      render();
    };
    input.addEventListener("input", handler);
  });

  $("btn-example").addEventListener("click", loadExample);
  $("btn-download").addEventListener("click", downloadJson);
  $("btn-print").addEventListener("click", savePdf);

  $("btn-reset").addEventListener("click", () => {
    localStorage.removeItem(STORE_KEY);
    loadExample();
  });

  $("file-input").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      loadObject(JSON.parse(await file.text()));
      setStatus(`Loaded ${file.name}`, "ok");
    } catch (err) {
      setStatus(`Cannot load file: ${err.message}`, "err");
    }
    e.target.value = "";
  });

  window.addEventListener("resize", fitPreview);
}

async function init() {
  wire();

  if (typeof nunjucks === "undefined") {
    setStatus("Failed to load nunjucks from CDN. Check your connection and reload.", "err");
    return;
  }
  nunjucks.configure({ autoescape: true });

  try {
    const res = await fetch(TEMPLATE_URL, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    templateSrc = await res.text();
  } catch (err) {
    setStatus(`Cannot load template (${TEMPLATE_URL}): ${err.message}`, "err");
    return;
  }

  // restore last session, else example data
  const stored = localStorage.getItem(STORE_KEY);
  if (stored) {
    try {
      loadObject(JSON.parse(stored), { save: false });
      setStatus("Restored your last session.", "ok");
      return;
    } catch (_) { /* corrupted: fall through to example */ }
  }
  await loadExample();
}

init();
