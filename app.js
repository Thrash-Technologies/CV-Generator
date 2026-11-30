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

const SECTION_TYPES = ["entries", "paragraph", "contact", "groups", "bullets"];
const TYPE_LABEL = {
  entries: "ENTRIES",
  paragraph: "TEXT",
  contact: "CONTACT",
  groups: "GROUPS",
  bullets: "LIST",
};

const $ = (id) => document.getElementById(id);
const editor = $("editor");
const preview = $("preview");
const stage = $("stage");
const placeholder = $("placeholder");
const statusEl = $("status");
const formBox = $("sections-form");

let templateSrc = "";
let data = null;          // parsed CV data (single source of truth)
let saveTimer = null;
let renderTimer = null;
let fontsReady = Promise.resolve();

/* ---------------- helpers ---------------- */

function esc(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function splitLines(v) {
  return v.split("\n").map((s) => s.trim()).filter(Boolean);
}

function setPath(obj, path, value) {
  const parts = path.split(".");
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i];
    if (cur[key] == null) cur[key] = /^\d+$/.test(parts[i + 1]) ? [] : {};
    cur = cur[key];
  }
  cur[parts[parts.length - 1]] = value;
}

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

/* ---------------- preview rendering ---------------- */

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

function scheduleRender() {
  clearTimeout(renderTimer);
  renderTimer = setTimeout(render, 200);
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

  preview.style.height = `${h}px`;
  preview.style.transform = `scale(${scale})`;
  stage.style.width = `${A4_WIDTH_PX * scale}px`;
  stage.style.height = `${h * scale}px`;
}

/* ---------------- form ---------------- */

function blankEntry() {
  return { title: "", date: "", role: "", bullets: [] };
}

function newSection(type) {
  switch (type) {
    case "contact":
      return { title: "Contact", type: "contact", columns: [[{ label: "Email", value: "" }]] };
    case "paragraph":
      return { title: "About Me", type: "paragraph", text: "" };
    case "groups":
      return { title: "Skills", type: "groups", groups: [{ name: "", text: "" }] };
    case "bullets":
      return { title: "Achievements", type: "bullets", items: [] };
    case "entries":
    default:
      return { title: "Experience", type: "entries", entries: [blankEntry()] };
  }
}

function sectionCard(s, idx) {
  const p = `sections.${idx}`;
  const label = TYPE_LABEL[s.type] || String(s.type || "?").toUpperCase();
  let body = "";

  if (s.type === "contact") {
    const cols = s.columns || [];
    body = cols.map((col, ci) => {
      const rows = (col || []).map((it, ii) => `
        <div class="row">
          <input class="lbl" data-path="${p}.columns.${ci}.${ii}.label" placeholder="Label" value="${esc(it.label)}">
          <input data-path="${p}.columns.${ci}.${ii}.value" placeholder="Value" value="${esc(it.value)}">
          <input class="url" data-path="${p}.columns.${ci}.${ii}.url" placeholder="Link (optional)" value="${esc(it.url || "")}">
          <button class="mini danger" data-act="del-item" data-idx="${idx}" data-c="${ci}" data-i="${ii}" title="Remove item">✕</button>
        </div>`).join("");
      return `
        <div class="group-row">
          <span class="flabel">Column ${ci + 1}</span>
          ${rows || `<span class="hint">Empty column.</span>`}
          <div class="row"><button class="mini" data-act="add-item" data-idx="${idx}" data-c="${ci}">+ Item</button></div>
        </div>`;
    }).join("");
    body += `
      <div class="row">
        <button class="mini" data-act="add-col" data-idx="${idx}">+ Column</button>
        ${cols.length > 1 ? `<button class="mini danger" data-act="del-col" data-idx="${idx}" data-i="${cols.length - 1}">− Last column</button>` : ""}
      </div>`;
  } else if (s.type === "paragraph") {
    body = `<textarea data-path="${p}.text" placeholder="Write a short paragraph…">${esc(s.text || "")}</textarea>`;
  } else if (s.type === "entries") {
    const entries = s.entries || [];
    body = entries.map((e, ei) => `
      <div class="entrycard">
        <div class="cardhead">
          <span class="flabel">Entry ${ei + 1}</span>
          <button class="mini danger" data-act="del-entry" data-idx="${idx}" data-i="${ei}">Remove</button>
        </div>
        <input data-path="${p}.entries.${ei}.title" placeholder="Company / project name" value="${esc(e.title)}">
        <div class="row">
          <input data-path="${p}.entries.${ei}.date" placeholder="Date (optional)" value="${esc(e.date || "")}">
          <input data-path="${p}.entries.${ei}.role" placeholder="Role (optional)" value="${esc(e.role || "")}">
        </div>
        <textarea data-path="${p}.entries.${ei}.bullets" data-lines placeholder="One achievement per line…">${esc((e.bullets || []).join("\n"))}</textarea>
      </div>`).join("");
    body += `<div class="row"><button class="mini" data-act="add-entry" data-idx="${idx}">+ Entry</button></div>`;
  } else if (s.type === "groups") {
    const groups = s.groups || [];
    body = groups.map((g, gi) => `
      <div class="group-row">
        <div class="row">
          <input data-path="${p}.groups.${gi}.name" placeholder="Group name" value="${esc(g.name)}">
          <button class="mini danger" data-act="del-group" data-idx="${idx}" data-i="${gi}" title="Remove group">✕</button>
        </div>
        <input data-path="${p}.groups.${gi}.text" placeholder="Skill one, Skill two, …" value="${esc(g.text)}">
      </div>`).join("");
    body += `<div class="row"><button class="mini" data-act="add-group" data-idx="${idx}">+ Group</button></div>`;
  } else if (s.type === "bullets") {
    body = `<textarea data-path="${p}.items" data-lines placeholder="One item per line…">${esc((s.items || []).join("\n"))}</textarea>`;
  } else {
    body = `<span class="hint">Unknown section type — edit it in the JSON tab.</span>`;
  }

  return `
    <div class="scard">
      <div class="shead">
        <span class="stype">${label}</span>
        <input data-path="${p}.title" placeholder="Section title" value="${esc(s.title || "")}">
        <span class="sbtns">
          <button class="mini" data-act="up" data-idx="${idx}" title="Move up">↑</button>
          <button class="mini" data-act="down" data-idx="${idx}" title="Move down">↓</button>
          <button class="mini danger" data-act="del-sec" data-idx="${idx}" title="Delete section">✕</button>
        </span>
      </div>
      <div class="sbody">${body}</div>
    </div>`;
}

function renderForm() {
  if (!data) return;
  data.header = data.header || {};
  data.sections = data.sections || [];

  document.querySelector('[data-path="header.name"]').value = data.header.name || "";
  document.querySelector('[data-path="header.tagline"]').value = data.header.tagline || "";

  formBox.innerHTML = data.sections.length
    ? data.sections.map(sectionCard).join("")
    : `<div class="empty">No sections yet — add one below.</div>`;
}

function commit() {
  syncEditor();
  persist();
  scheduleRender();
}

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
  data.header = data.header || {};
  data.sections = data.sections || [];
  // sanitize section shapes so the form can rely on them
  for (const s of data.sections) {
    if (s.type === "entries") s.entries = s.entries || [];
    if (s.type === "groups") s.groups = s.groups || [];
    if (s.type === "contact") s.columns = s.columns || [];
    if (s.type === "bullets") s.items = s.items || [];
  }
  syncEditor();
  syncThemeInputs();
  renderForm();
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
      renderForm();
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

  // form: typing -> data (no rebuild, keeps focus)
  $("pane-form").addEventListener("input", (e) => {
    const el = e.target;
    if (!el.dataset || !el.dataset.path || !data) return;
    const value = el.dataset.lines !== undefined ? splitLines(el.value) : el.value;
    setPath(data, el.dataset.path, value);
    commit();
  });

  // form: structural actions -> rebuild
  $("pane-form").addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-act]");
    if (!btn || !data) return;
    e.preventDefault();
    const act = btn.dataset.act;
    const idx = Number(btn.dataset.idx);
    const i = Number(btn.dataset.i);
    const S = data.sections;
    const sec = S[idx];

    switch (act) {
      case "add-section": {
        const type = $("add-type").value;
        S.push(newSection(SECTION_TYPES.includes(type) ? type : "entries"));
        break;
      }
      case "del-sec":
        S.splice(idx, 1);
        break;
      case "up":
        if (idx > 0) [S[idx - 1], S[idx]] = [S[idx], S[idx - 1]];
        break;
      case "down":
        if (idx < S.length - 1) [S[idx + 1], S[idx]] = [S[idx], S[idx + 1]];
        break;
      case "add-entry":
        (sec.entries = sec.entries || []).push(blankEntry());
        break;
      case "del-entry":
        sec.entries.splice(i, 1);
        break;
      case "add-group":
        (sec.groups = sec.groups || []).push({ name: "", text: "" });
        break;
      case "del-group":
        sec.groups.splice(i, 1);
        break;
      case "add-col":
        (sec.columns = sec.columns || []).push([{ label: "", value: "" }]);
        break;
      case "del-col":
        sec.columns.splice(i, 1);
        break;
      case "add-item":
        (sec.columns[btn.dataset.c] = sec.columns[btn.dataset.c] || []).push({ label: "", value: "" });
        break;
      case "del-item":
        sec.columns[btn.dataset.c].splice(i, 1);
        break;
      default:
        return;
    }
    renderForm();
    commit();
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
      syncEditor();
      persist();
      scheduleRender();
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
