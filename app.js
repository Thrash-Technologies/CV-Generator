// CV Generator Web — client-side renderer for GitHub Pages.
// Copyright (C) 2026 Muhammad Zaini. GPL-3.0-or-later. See LICENSE.
"use strict";

const TEMPLATE_URLS = {
  cv: "templates/cv.html.j2",
  resume: "templates/resume.html.j2",
  portfolio: "templates/portfolio.html.j2",
};
const EXAMPLE_URLS = {
  cv: "data/example.json",
  resume: "data/example-resume.json",
  portfolio: "data/example-portfolio.json",
};
const STORE_KEYS = {
  cv: "cv-generator-data",
  resume: "resume-generator-data",
  portfolio: "portfolio-generator-data",
};
const LAST_LAYOUT_KEY = "document-generator-last-layout";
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

let templateSrc = {};
let data = null;          // parsed document data (single source of truth)
let saveTimer = null;
let renderTimer = null;
let editorTimer = null;
let editorDirty = false;  // the JSON tab holds text that is not applied yet
const histories = {};     // one undo history per document type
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

function layoutOf(obj = data) {
  return obj && ["resume", "portfolio"].includes(obj.layout) ? obj.layout : "cv";
}

function storeKey() {
  return STORE_KEYS[layoutOf()];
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

// Reading or writing localStorage throws when the browser blocks storage.
function readStore(key) {
  try { return localStorage.getItem(key); } catch (_) { return null; }
}

function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(storeKey(), JSON.stringify(data));
      localStorage.setItem(LAST_LAYOUT_KEY, layoutOf());
    } catch (_) { /* storage full/blocked: preview still works */ }
  }, 300);
}

/* ---------------- undo ---------------- */

function historyOf(layout = layoutOf()) {
  if (!histories[layout]) {
    histories[layout] = createHistory();
    // Uploading a file replaces the saved document of that type: keep it as the first step.
    try {
      const saved = JSON.parse(readStore(STORE_KEYS[layout]));
      if (saved && layoutOf(saved) === layout) histories[layout].record(JSON.stringify(normalize(saved)));
    } catch (_) { /* nothing usable saved */ }
  }
  return histories[layout];
}

function record(key = null) {
  historyOf().record(JSON.stringify(data), key);
  syncUndoButtons();
}

function syncUndoButtons() {
  $("btn-undo").disabled = !editorDirty && !historyOf().canUndo();
  $("btn-redo").disabled = !historyOf().canRedo();
}

function travel(step) {
  if (!data) return;
  if (editorDirty) {
    try {
      loadObject(JSON.parse(editor.value), { fromEditor: true });
    } catch (_) {
      restore(historyOf().current());
      setStatus("Went back to the last valid JSON.", "ok");
      return;
    }
  }
  const snapshot = historyOf().move(step);
  if (!snapshot) {
    setStatus(step < 0 ? "Nothing left to undo." : "Nothing left to redo.", "info");
    return;
  }
  restore(snapshot);
  setStatus(step < 0 ? "Undone." : "Redone.", "ok");
}

// Show a snapshot without losing the field and scroll position the user was at.
function restore(snapshot) {
  const path = document.activeElement?.dataset?.path;
  const pane = document.querySelector(".pane.active");
  const boxes = [];
  for (let el = pane; el; el = el.parentElement) boxes.push([el, el.scrollTop]);
  loadObject(JSON.parse(snapshot));
  if (path) document.querySelector(`[data-path="${path}"]`)?.focus({ preventScroll: true });
  for (const [el, top] of boxes) el.scrollTop = top;
}

/* ---------------- preview rendering ---------------- */

function fontLink(font) {
  const fam = encodeURIComponent(font).replace(/%20/g, "+");
  return `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${fam}:wght@400;700&display=block">`;
}

function render() {
  if (!data) return;

  const theme = { ...DEFAULT_THEME, ...(data.theme || {}) };
  const ctx = { ...data, theme, meta: data.meta || {} };

  let html;
  try {
    html = nunjucks.renderString(templateSrc[layoutOf()], ctx);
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
  const identity = $("f-id");
  if (layoutOf() === "portfolio") {
    $("content-label").textContent = "Projects";
    identity.innerHTML = `
      <div class="field"><label>Portfolio heading</label><input data-path="title" placeholder="PORTFOLIO" value="${esc(data.title || "PORTFOLIO")}"></div>`;
    formBox.innerHTML = portfolioForm();
    $("addbar").hidden = true;
    $("data-help").hidden = true;
    return;
  }

  if (layoutOf() === "resume") {
    const profile = data.profile || {};
    $("content-label").textContent = "Resume content";
    identity.innerHTML = `
      <div class="field"><label>Full name</label><input data-path="profile.name" placeholder="Jane Doe" value="${esc(profile.name || "")}"></div>
      <div class="field"><label>Professional title</label><input data-path="profile.role" placeholder="Software Engineer" value="${esc(profile.role || "")}"></div>
      <div class="grid2">
        <div class="field"><label>Email</label><input data-path="profile.email" placeholder="jane@example.com" value="${esc(profile.email || "")}"></div>
        <div class="field"><label>Phone</label><input data-path="profile.phone" placeholder="+1 555 555 5555" value="${esc(profile.phone || "")}"></div>
        <div class="field"><label>Location</label><input data-path="profile.location" placeholder="City, Country" value="${esc(profile.location || "")}"></div>
        <div class="field"><label>Website</label><input data-path="profile.website" placeholder="https://example.com" value="${esc(profile.website || "")}"></div>
        <div class="field"><label>LinkedIn URL</label><input data-path="profile.linkedin" placeholder="https://linkedin.com/in/…" value="${esc(profile.linkedin || "")}"></div>
        <div class="field"><label>GitHub URL</label><input data-path="profile.github" placeholder="https://github.com/…" value="${esc(profile.github || "")}"></div>
      </div>
      <div class="field"><label>Professional summary</label><textarea data-path="summary" placeholder="A short overview of your experience and strengths…">${esc(data.summary || "")}</textarea></div>`;
    formBox.innerHTML = resumeForm();
    $("addbar").hidden = true;
    $("data-help").hidden = true;
    return;
  }

  $("content-label").textContent = "Sections";
  identity.innerHTML = `
    <div class="field"><label>Full name</label><input data-path="header.name" placeholder="Jane Doe"></div>
    <div class="field"><label>Tagline / professional title</label><input data-path="header.tagline" placeholder="Lead Game Developer"></div>`;
  data.header = data.header || {};
  data.sections = data.sections || [];

  document.querySelector('[data-path="header.name"]').value = data.header.name || "";
  document.querySelector('[data-path="header.tagline"]').value = data.header.tagline || "";

  formBox.innerHTML = data.sections.length
    ? data.sections.map(sectionCard).join("")
    : `<div class="empty">No sections yet — add one below.</div>`;
  $("addbar").hidden = false;
  $("data-help").hidden = false;
}

function resumeForm() {
  const field = (path, value, placeholder) =>
    `<input data-path="${path}" value="${esc(value || "")}" placeholder="${placeholder}">`;
  const bullets = (path, values) =>
    `<textarea data-path="${path}" data-lines placeholder="One achievement per line…">${esc((values || []).join("\n"))}</textarea>`;
  const card = (kind, idx, body) => `
    <div class="entrycard">
      <div class="cardhead"><span class="flabel">${kind} ${idx + 1}</span>
        <button class="mini danger" data-act="del-resume-item" data-kind="${kind.toLowerCase()}" data-i="${idx}">Remove</button>
      </div>${body}</div>`;
  const section = (title, items, renderItem, kind) => `
    <div class="resume-section">
      <div class="resume-title">${title}</div>
      ${items.map(renderItem).join("")}
      <button class="mini" data-act="add-resume-item" data-kind="${kind}">+ Add ${kind}</button>
    </div>`;

  return `
    ${section("Experience", data.experience, (item, i) => card("Experience", i, `
      ${field(`experience.${i}.company`, item.company, "Company")}
      <div class="row">${field(`experience.${i}.role`, item.role, "Role")}${field(`experience.${i}.date`, item.date, "Dates")}</div>
      ${field(`experience.${i}.location`, item.location, "Location (optional)")}
      ${bullets(`experience.${i}.bullets`, item.bullets)}`), "experience")}
    ${section("Projects", data.projects, (item, i) => card("Project", i, `
      ${field(`projects.${i}.name`, item.name, "Project name")}
      <div class="row">${field(`projects.${i}.role`, item.role, "Role")}${field(`projects.${i}.date`, item.date, "Date")}</div>
      ${bullets(`projects.${i}.bullets`, item.bullets)}`), "project")}
    ${section("Education", data.education, (item, i) => card("Education", i, `
      ${field(`education.${i}.school`, item.school, "School")}
      <div class="row">${field(`education.${i}.degree`, item.degree, "Degree")}${field(`education.${i}.date`, item.date, "Dates")}</div>
      ${field(`education.${i}.details`, item.details, "Additional details (optional)")}`), "education")}
    ${section("Skills", data.skills, (item, i) => card("Skills", i, `
      ${field(`skills.${i}.category`, item.category, "Category")}
      <textarea data-path="skills.${i}.items" data-lines placeholder="One skill per line…">${esc((item.items || []).join("\n"))}</textarea>`), "skills")}`;
}

function portfolioForm() {
  const field = (path, value, placeholder) =>
    `<input data-path="${path}" value="${esc(value || "")}" placeholder="${placeholder}">`;
  const projects = data.projects.map((project, i) => `
    <div class="entrycard">
      <div class="cardhead"><span class="flabel">Project ${i + 1}</span>
        <button class="mini danger" data-act="del-portfolio-project" data-i="${i}">Remove</button>
      </div>
      ${field(`projects.${i}.title`, project.title, "Project title")}
      ${field(`projects.${i}.subtitle`, project.subtitle, "Team, role, and event")}
      <div class="field"><label>Project description and story</label>
        <textarea data-path="projects.${i}.paragraphs" data-lines placeholder="One paragraph per line…">${esc((project.paragraphs || []).join("\n"))}</textarea>
      </div>
      ${field(`projects.${i}.image`, project.image, "Image URL (optional)")}
      <div class="row">
        ${field(`projects.${i}.demo`, project.demo, "Demo URL")}
        ${field(`projects.${i}.download`, project.download, "Download URL")}
      </div>
      ${field(`projects.${i}.github`, project.github, "GitHub URL")}
    </div>`).join("");
  return `${projects || `<div class="empty">Add a project to start your portfolio.</div>`}
    <button class="mini" data-act="add-portfolio-project">+ Add project</button>`;
}

function commit(key = null) {
  syncEditor();
  record(key);
  persist();
  scheduleRender();
}

function syncEditor() {
  editor.value = JSON.stringify(data, null, 2);
  editorDirty = false;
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

// Fill in the parts the form relies on.
function normalize(obj) {
  obj.layout = layoutOf(obj);
  if (obj.layout === "resume") {
    obj.profile = obj.profile || {};
    obj.experience = obj.experience || [];
    obj.projects = obj.projects || [];
    obj.education = obj.education || [];
    obj.skills = obj.skills || [];
    for (const item of [...obj.experience, ...obj.projects]) item.bullets = item.bullets || [];
    for (const item of obj.skills) item.items = item.items || [];
  }
  if (obj.layout === "portfolio") {
    obj.title = obj.title || "PORTFOLIO";
    obj.projects = obj.projects || [];
    for (const project of obj.projects) project.paragraphs = project.paragraphs || [];
  }
  if (obj.layout === "cv") {
    obj.header = obj.header || {};
    obj.sections = obj.sections || [];
    // sanitize section shapes so the form can rely on them
    for (const s of obj.sections) {
      if (s.type === "entries") s.entries = s.entries || [];
      if (s.type === "groups") s.groups = s.groups || [];
      if (s.type === "contact") s.columns = s.columns || [];
      if (s.type === "bullets") s.items = s.items || [];
    }
  }
  return obj;
}

function loadObject(obj, { save = true, fromEditor = false } = {}) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    throw new Error("the document must be a JSON object ({ … })");
  }
  clearTimeout(editorTimer); // a pending edit belongs to the previous document
  data = normalize(obj);
  $("document-type").value = data.layout;
  try {
    localStorage.setItem(LAST_LAYOUT_KEY, data.layout);
  } catch (_) { /* storage blocked: the selected layout remains in memory */ }
  if (fromEditor) editorDirty = false;
  else syncEditor(); // rewriting the text while typing moves the cursor
  record(fromEditor ? "json" : null);
  syncThemeInputs();
  renderForm();
  if (save) persist();
  render();
}

function applyEditor() {
  clearTimeout(editorTimer);
  editorDirty = true;
  syncUndoButtons();
  editorTimer = setTimeout(() => {
    try {
      const obj = JSON.parse(editor.value);
      loadObject(obj, { fromEditor: true });
      setStatus("Preview updated.", "ok");
    } catch (err) {
      setStatus(`Invalid JSON — ${err.message} (showing last valid preview)`, "err");
    }
  }, 350);
}

/* ---------------- actions ---------------- */

function confirmReplace() {
  return !data || confirm(`Replace the current ${layoutOf()} with the example? You can undo this until you close the page.`);
}

async function loadExample(layout = layoutOf()) {
  try {
    const res = await fetch(EXAMPLE_URLS[layout], { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    loadObject(await res.json());
    setStatus("Loaded example data. Replace it with your own.", "ok");
  } catch (err) {
    $("document-type").value = layoutOf();
    setStatus(`Failed to load example: ${err.message}`, "err");
  }
}

function downloadJson() {
  const blob = new Blob([JSON.stringify(data, null, 2) + "\n"], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${layoutOf()}-data.json`;
  a.click();
  URL.revokeObjectURL(url);
  setStatus("JSON downloaded.", "ok");
}

async function savePdf() {
  setStatus('In the print dialog choose "Save as PDF" (A4). Enable "Background graphics" to preserve the theme.', "info");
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
    commit(el.dataset.path);
  });

  // form: structural actions -> rebuild
  $("pane-form").addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-act]");
    if (!btn || !data) return;
    e.preventDefault();
    const act = btn.dataset.act;
    const idx = Number(btn.dataset.idx);
    const i = Number(btn.dataset.i);
    const S = data.sections || [];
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
      case "add-resume-item": {
        const kind = btn.dataset.kind;
        const targets = {
          experience: ["experience", { company: "", role: "", location: "", date: "", bullets: [] }],
          project: ["projects", { name: "", role: "", date: "", bullets: [] }],
          education: ["education", { school: "", degree: "", date: "", details: "" }],
          skills: ["skills", { category: "", items: [] }],
        };
        if (!targets[kind]) return;
        const [key, item] = targets[kind];
        data[key].push(item);
        break;
      }
      case "del-resume-item": {
        const key = { experience: "experience", project: "projects", education: "education", skills: "skills" }[btn.dataset.kind];
        if (!key) return;
        data[key].splice(i, 1);
        break;
      }
      case "add-portfolio-project":
        (data.projects = data.projects || []).push({
          title: "",
          subtitle: "",
          paragraphs: [],
          image: "",
          demo: "",
          download: "",
          github: "",
        });
        break;
      case "del-portfolio-project":
        data.projects.splice(i, 1);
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
      commit(`theme.${key}`);
    };
    input.addEventListener("input", handler);
  });

  $("btn-example").addEventListener("click", () => {
    if (confirmReplace()) loadExample();
  });
  $("btn-download").addEventListener("click", downloadJson);
  $("btn-print").addEventListener("click", savePdf);

  $("btn-reset").addEventListener("click", () => {
    if (!confirmReplace()) return;
    clearTimeout(saveTimer);
    try { localStorage.removeItem(storeKey()); } catch (_) { /* storage blocked */ }
    loadExample();
  });

  $("document-type").addEventListener("change", async (e) => {
    if (data) {
      clearTimeout(saveTimer);
      try {
        localStorage.setItem(storeKey(), JSON.stringify(data));
      } catch (_) { /* storage full/blocked: the in-memory document remains usable */ }
    }
    const layout = e.target.value;
    const saved = readStore(STORE_KEYS[layout]);
    if (saved) {
      try {
        loadObject(JSON.parse(saved), { save: false });
        setStatus(`Restored your saved ${layout}.`, "ok");
        return;
      } catch (err) {
        setStatus(`Saved ${layout} data is invalid: ${err.message}`, "err");
      }
    }
    await loadExample(layout);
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

  $("btn-undo").addEventListener("click", () => travel(-1));
  $("btn-redo").addEventListener("click", () => travel(1));
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && data) {
      e.preventDefault();
      savePdf();
      return;
    }
    const step = undoKey(e);
    // The JSON tab is plain text: there the browser's own undo is more exact.
    if (!step || e.target === editor) return;
    e.preventDefault();
    travel(step);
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
    const templates = await Promise.all(Object.entries(TEMPLATE_URLS).map(async ([layout, url]) => {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
      return [layout, await res.text()];
    }));
    templateSrc = Object.fromEntries(templates);
  } catch (err) {
    setStatus(`Cannot load document template: ${err.message}`, "err");
    return;
  }

  // restore last session, else example data
  const preferredKey = STORE_KEYS[readStore(LAST_LAYOUT_KEY)];
  const stored = [preferredKey, STORE_KEYS.cv, STORE_KEYS.resume, STORE_KEYS.portfolio]
    .filter(Boolean).map(readStore).find(Boolean);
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
