/* AIM Run — the owner's code editor + runner on the phone, with AIM's AI.
   Projects live on the phone (IndexedDB). HTML/CSS/JS run in a locked sandbox frame, Python in Pyodide (a worker).
   The AI (chat that edits the code, and "add code" that finds the right place) is the `run` function on the
   owner's Mac server, with the same AIM account. */
"use strict";

const VERSION = "1.0 · 2026-12-16";
const SUPABASE_URL = "https://aim-server.tailb5f2e1.ts.net";
const SUPABASE_KEY = "sb_publishable_Zi-hSqkXHAIOI_-asYt4Z2_Dwuru82h";   // public by design (the server checks the owner)
const SESSION_KEY = "sb-aim-server-auth-token";                          // the same sign-in as the AIM app
const FN = "run";
const SPARK = '<svg viewBox="0 0 24 24"><path d="M12 2.5c.5 4.6 2.9 7 7.5 7.5-4.6.5-7 2.9-7.5 7.5-.5-4.6-2.9-7-7.5-7.5 4.6-.5 7-2.9 7.5-7.5z"/><path d="M19 15.5c.2 1.7 1 2.5 2.7 2.7-1.7.2-2.5 1-2.7 2.7-.2-1.7-1-2.5-2.7-2.7 1.7-.2 2.5-1 2.7-2.7z"/></svg>';
const ICON_COPY = '<svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>';
const ICON_CHECK = '<svg viewBox="0 0 24 24"><path d="m5 12 5 5 9-10"/></svg>';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ---------- the visible area (keyboard open = smaller), like the AIM app ---------- */
(function fitViewport() {
  const vv = window.visualViewport;
  const set = () => {
    const h = vv ? vv.height : innerHeight, top = vv ? vv.offsetTop : 0;
    document.documentElement.style.setProperty("--app-h", h + "px");
    document.documentElement.style.setProperty("--app-top", top + "px");
    document.body.style.top = top + "px";
  };
  if (vv) { vv.addEventListener("resize", set); vv.addEventListener("scroll", set); }
  addEventListener("resize", set);
  addEventListener("orientationchange", () => [60, 250, 600].forEach((ms) => setTimeout(() => { scrollTo(0, 0); set(); }, ms)));
  set();
})();

/* ---------- small UI helpers ---------- */
let toastT;
function toast(msg, ms = 2600) {
  const t = $("toast"); t.textContent = msg; t.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, ms);
}
/** A small dialog. buttons: [{label, value, cls}] ; input: default text (shows a text field). Resolves to {value, text}. */
function dialog(msg, buttons, input) {
  return new Promise((resolve) => {
    $("dlgMsg").textContent = msg;
    const inp = $("dlgIn");
    inp.hidden = input === undefined; inp.value = input ?? "";
    const box = $("dlgBtns"); box.innerHTML = "";
    const done = (value) => { $("dlg").hidden = true; dlgClose = null; resolve({ value, text: inp.value }); };
    for (const b of buttons) {
      const el = document.createElement("button"); el.type = "button"; el.textContent = b.label; if (b.cls) el.className = b.cls;
      el.onclick = () => done(b.value); box.appendChild(el);
    }
    inp.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); done(buttons[0].value); } };
    dlgClose = () => done(null);
    $("dlg").hidden = false;
    if (!inp.hidden) setTimeout(() => { inp.focus(); inp.select(); }, 30);
  });
}
let dlgClose = null;
$("dlg").addEventListener("click", (e) => { if (e.target === $("dlg") && dlgClose) dlgClose(); });
const ask = async (msg, value, ok = "אישור") => { const r = await dialog(msg, [{ label: ok, value: true, cls: "main" }, { label: "ביטול", value: false, cls: "cancel" }], value); return r.value ? r.text.trim() : null; };
const confirmBox = async (msg, ok = "אישור", warn = false) => (await dialog(msg, [{ label: ok, value: true, cls: warn ? "warn" : "main" }, { label: "ביטול", value: false, cls: "cancel" }])).value === true;
const choose = async (msg, options) => (await dialog(msg, [...options, { label: "ביטול", value: null, cls: "cancel" }])).value;

/* ---------- full-screen sheets, with the phone's back button closing them ---------- */
const openSheets = [];
function openSheet(id) {
  const el = $(id);
  if (!el.hidden) return;
  el.hidden = false; openSheets.push(id);
  try { history.pushState({ sheet: id }, ""); } catch (e) {}
}
function closeSheet(id, fromHistory) {
  const el = $(id);
  if (el.hidden) return;
  el.hidden = true;
  const i = openSheets.lastIndexOf(id); if (i >= 0) openSheets.splice(i, 1);
  if (id === "runSheet") stopRun();
  if (!fromHistory) { try { if (history.state && history.state.sheet === id) { ignorePop = true; history.back(); } } catch (e) {} }
}
let ignorePop = false;
addEventListener("popstate", () => {
  if (ignorePop) { ignorePop = false; return; }
  if (!$("dlg").hidden && dlgClose) { dlgClose(); return; }
  const top = openSheets[openSheets.length - 1];
  if (top) closeSheet(top, true);
});
document.querySelectorAll("[data-close]").forEach((b) => { b.onclick = () => closeSheet(b.closest(".sheet").id); });

/* ---------- markdown (the AIM app's renderer) ---------- */
function inline(s) {
  return s
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
    .replace(/(^|[\s(])(https?:\/\/[^\s<]+)/g, '$1<a href="$2" target="_blank" rel="noopener">$2</a>');
}
function md(src) {
  const lines = String(src || "").replace(/\r/g, "").split("\n");
  const out = []; let para = [], list = null, i = 0, m;
  const flushP = () => { if (para.length) { out.push('<p dir="auto">' + para.map((l) => inline(esc(l))).join("<br>") + "</p>"); para = []; } };
  const flushL = () => { if (list) { out.push("<" + list.t + ">" + list.items.map((x) => '<li dir="auto">' + inline(esc(x)) + "</li>").join("") + "</" + list.t + ">"); list = null; } };
  while (i < lines.length) {
    const l = lines[i];
    if (/^\s*```/.test(l)) {
      flushP(); flushL(); const buf = []; i++;
      while (i < lines.length && !/^\s*```/.test(lines[i])) buf.push(lines[i++]);
      i++; out.push('<div class="codeblk"><button class="copy-code" type="button" aria-label="העתקה">⧉</button><pre><code>' + esc(buf.join("\n")) + "</code></pre></div>"); continue;
    }
    if ((m = l.match(/^\s*[-*•]\s+(.*)/))) { flushP(); if (!list || list.t !== "ul") { flushL(); list = { t: "ul", items: [] }; } list.items.push(m[1]); i++; continue; }
    if ((m = l.match(/^\s*\d+[.)]\s+(.*)/))) { flushP(); if (!list || list.t !== "ol") { flushL(); list = { t: "ol", items: [] }; } list.items.push(m[1]); i++; continue; }
    if ((m = l.match(/^#{1,4}\s+(.*)/))) { flushP(); flushL(); out.push('<h4 dir="auto">' + inline(esc(m[1])) + "</h4>"); i++; continue; }
    if (!l.trim()) { flushP(); flushL(); i++; continue; }
    flushL(); para.push(l); i++;
  }
  flushP(); flushL();
  return out.join("");
}
document.addEventListener("click", (e) => {
  const b = e.target.closest(".copy-code"); if (!b) return;
  const code = b.parentElement.querySelector("code"); if (!code) return;
  copyText(code.textContent).then(() => { b.classList.add("done"); b.textContent = "✓"; setTimeout(() => { b.classList.remove("done"); b.textContent = "⧉"; }, 1500); });
});
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch (e) {
    const ta = document.createElement("textarea"); ta.value = t; ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); } catch (e2) {} ta.remove(); return true;
  }
}

/* ---------- storage: projects on the phone (IndexedDB) ---------- */
const DB = {
  db: null,
  open() {
    return this.db || (this.db = new Promise((res, rej) => {
      const r = indexedDB.open("aim-run", 1);
      r.onupgradeneeded = () => { r.result.createObjectStore("projects", { keyPath: "id" }); r.result.createObjectStore("kv"); };
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    }));
  },
  async req(store, mode, fn) {
    const db = await this.open();
    return new Promise((res, rej) => {
      const t = db.transaction(store, mode); const r = fn(t.objectStore(store));
      t.oncomplete = () => res(r ? r.result : undefined); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
    });
  },
  all() { return this.req("projects", "readonly", (s) => s.getAll()); },
  get(id) { return this.req("projects", "readonly", (s) => s.get(id)); },
  put(p) { return this.req("projects", "readwrite", (s) => s.put(p)); },
  del(id) { return this.req("projects", "readwrite", (s) => s.delete(id)); },
  kget(k) { return this.req("kv", "readonly", (s) => s.get(k)); },
  kset(k, v) { return this.req("kv", "readwrite", (s) => s.put(v, k)); },
};
const LS = {
  get(k, d) { try { const v = localStorage.getItem("aimrun-" + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem("aimrun-" + k, JSON.stringify(v)); } catch (e) {} },
};

/* ---------- files ---------- */
const BINARY_EXT = /\.(png|jpe?g|gif|webp|bmp|ico|svgz|mp3|wav|ogg|m4a|mp4|webm|woff2?|ttf|otf|pdf|zip|wasm)$/i;
const extOf = (n) => (String(n).match(/\.([a-z0-9]+)$/i) || [, ""])[1].toLowerCase();
function kindOf(name) {
  const e = extOf(name);
  if (e === "html" || e === "htm") return "html";
  if (e === "css") return "css";
  if (["js", "mjs", "cjs", "jsx", "ts", "json"].includes(e)) return "js";
  if (e === "py") return "py";
  return "other";
}
function modeFor(name) {
  const e = extOf(name);
  const m = {
    html: "htmlmixed", htm: "htmlmixed", xml: "xml", svg: "xml", css: "css", scss: "text/x-scss", less: "text/x-less",
    js: "javascript", mjs: "javascript", cjs: "javascript", jsx: "javascript", ts: "application/typescript", tsx: "application/typescript",
    json: "application/json", py: "python", c: "text/x-csrc", h: "text/x-csrc", cpp: "text/x-c++src", cc: "text/x-c++src", hpp: "text/x-c++src",
    java: "text/x-java", cs: "text/x-csharp", kt: "text/x-kotlin", scala: "text/x-scala", go: "go", rs: "rust", rb: "ruby", php: "php",
    sh: "shell", bash: "shell", zsh: "shell", sql: "sql", md: "markdown", yml: "yaml", yaml: "yaml", swift: "text/x-csrc", dart: "text/x-java",
  }[e];
  return m || null;
}
/* the code itself says what it is: used when the file name has no known ending */
function stripFences(t) {
  const m = String(t || "").match(/^\s*```[\w+#.-]*[^\n]*\n([\s\S]*?)\n?```\s*$/);
  return m ? m[1] : String(t || "");
}
function sniffCode(text) {
  const t = stripFences(text).trim();
  if (!t) return null;
  if (/^<\?php/i.test(t)) return { kind: "other", lang: "PHP" };
  if (/^(<!doctype\s+html|<html[\s>]|<head[\s>]|<body[\s>])/i.test(t)) return { kind: "html" };
  if (/^#include\s*[<"]/m.test(t)) return { kind: "other", lang: /\b(std::|cout|class\s+\w+\s*\{|template\s*<)/.test(t) ? "C++" : "C" };
  if (/\bpublic\s+static\s+void\s+main\s*\(/.test(t)) return { kind: "other", lang: /\bConsole\.Write/.test(t) ? "C#" : "Java" };
  if (/^package\s+main\b/m.test(t) || /^func\s+main\s*\(\)/m.test(t)) return { kind: "other", lang: "Go" };
  if (/^\s*fn\s+main\s*\(\)/m.test(t)) return { kind: "other", lang: "Rust" };
  if (/^\s*using\s+System\s*;/m.test(t)) return { kind: "other", lang: "C#" };
  // HTML anywhere: tags that open and close
  const tags = (t.match(/<\/?(div|span|p|a|button|canvas|script|style|body|head|h[1-6]|ul|li|section|main|input|table|svg|img|form|label)\b[^>]*>/gi) || []).length;
  if (/^</.test(t) && tags >= 2) return { kind: "html" };
  let js = 0, py = 0;
  const count = (re) => (t.match(re) || []).length;
  js += count(/\b(const|let|var)\s+[\w$\[{]/g) * 2 + count(/\bfunction\b/g) * 2 + count(/=>/g) + count(/\bconsole\.\w+\(/g) * 3;
  js += count(/\b(document|window)\.\w+/g) * 2 + count(/;\s*$/gm) + count(/\}\s*$/gm) + count(/===|!==/g) * 2;
  py += count(/^\s*def\s+\w+\s*\(.*\)\s*(->.*)?:\s*$/gm) * 4 + count(/^\s*(import\s+\w|from\s+[\w.]+\s+import\b)/gm) * 3;
  py += count(/\bprint\s*\(/g) * 2 + count(/^\s*(if|elif|else|for|while|with|try|except|class)\b.*:\s*$/gm) * 2;
  py += count(/\b(self|None|True|False|elif|lambda)\b/g) + count(/f["']/g) + count(/^\s*#(?!include)/gm);
  if (tags >= 3 && tags * 2 > js + py) return { kind: "html" };
  if (py > js && py >= 2) return { kind: "py" };
  if (js > py && js >= 2) return { kind: "js" };
  if (/^[\s\S]*?[.#]?[\w-]+[^{]*\{[^}]*:[^}]*;?[^}]*\}/.test(t) && !js && !py) return { kind: "css" };
  return null;
}
const SNIFF_MODE = { html: "htmlmixed", js: "javascript", py: "python", css: "css" };
const LANG_NAME = { c: "C", h: "C", cpp: "C++", cc: "C++", hpp: "C++", java: "Java", cs: "C#", kt: "Kotlin", go: "Go", rs: "Rust", rb: "Ruby", php: "PHP", sh: "Shell", bash: "Shell", swift: "Swift", dart: "Dart", ts: "TypeScript", tsx: "TypeScript", sql: "SQL", scala: "Scala" };
const normPath = (p) => String(p || "").trim().replace(/\\/g, "/").replace(/^\.\//, "").replace(/^\/+/, "").replace(/[?#].*$/, "");
function cleanName(n) { return normPath(n).replace(/\.\.\//g, "").replace(/[<>:"|*\u0000-\u001f]/g, "").slice(0, 120); }

/* ---------- state ---------- */
let P = null;                 // the open project {id, name, files:[{name, content, data?}], active, chat:[], storage:{}, created, updated}
const docs = new Map();       // file name → CodeMirror.Doc (each file keeps its own undo history)
const dirty = new Set();
let saveT = null;
const fileOf = (name) => P && P.files.find((f) => f.name === name);
const activeFile = () => P && fileOf(P.active);

/* ---------- the editor ---------- */
const cm = CodeMirror($("editor"), {
  value: "", lineNumbers: true, indentUnit: 2, tabSize: 2, indentWithTabs: false, lineWrapping: LS.get("wrap2", true),   // wrapped lines by default: on iPhone the number strip slid sideways with the code
  matchBrackets: true, autoCloseBrackets: true, autoCloseTags: true, styleActiveLine: true, inputStyle: "contenteditable",
  spellcheck: false, autocorrect: false, autocapitalize: false, direction: "ltr", viewportMargin: 30,
  extraKeys: {
    Tab: (c) => (c.somethingSelected() ? c.indentSelection("add") : c.replaceSelection(" ".repeat(c.getOption("indentUnit")), "end")),
    "Shift-Tab": (c) => c.indentSelection("subtract"),
    "Ctrl-/": "toggleComment", "Cmd-/": "toggleComment",
    "Ctrl-F": () => openFind(), "Cmd-F": () => openFind(),
    "Ctrl-Enter": () => runProject(), "Cmd-Enter": () => runProject(),
  },
});
function applyFont() { const s = LS.get("font", 14); document.documentElement.style.setProperty("--ed-size", s + "px"); $("fontVal").textContent = s; cm.refresh(); }
applyFont();

function docFor(f) {
  let d = docs.get(f.name);
  if (!d) {
    d = CodeMirror.Doc(f.content || "", modeFor(f.name) || (kindOf(f.name) === "other" ? SNIFF_MODE[(sniffCode(f.content) || {}).kind] || null : null));
    d.on("change", () => { dirty.add(f.name); scheduleSave(); });
    docs.set(f.name, d);
  }
  return d;
}
function indentFor(name) {
  const e = extOf(name);
  return e === "py" || e === "java" || e === "cs" || e === "kt" || e === "php" || e === "rs" || e === "c" || e === "cpp" ? 4 : 2;
}
function showFile(name) {
  const f = fileOf(name);
  $("emptyEd").hidden = true; $("editor").style.visibility = "";
  if (!f) {
    $("editor").style.visibility = "hidden";
    const box = $("emptyEd"); box.hidden = false;
    box.innerHTML = P && P.files.length ? "" : '<b>אין קבצים בפרויקט</b><span>צור קובץ חדש או ייבא קבצים מהטלפון.</span><button class="primary" id="emptyNew">קובץ חדש</button>';
    const b = $("emptyNew"); if (b) b.onclick = newFile;
    $("fname").textContent = "";
    renderTabs(); return;
  }
  if (f.data) {
    $("editor").style.visibility = "hidden";
    const box = $("emptyEd"); box.hidden = false;
    box.innerHTML = /^data:image\//.test(f.data) ? `<img src="${esc(f.data)}" alt="" style="max-width:80vw;max-height:50vh;border-radius:12px"><span dir="ltr">${esc(f.name)}</span>` : `<b dir="ltr">${esc(f.name)}</b><span>קובץ שאינו טקסט — הוא זמין לקוד בזמן הרצה.</span>`;
  } else {
    const ind = indentFor(f.name);
    cm.setOption("indentUnit", ind); cm.setOption("tabSize", ind);
    cm.swapDoc(docFor(f));
  }
  P.active = name;
  $("fname").textContent = name;
  renderTabs();
  setTimeout(() => cm.refresh(), 0);
}
function renderTabs() {
  const box = $("tabs"); box.innerHTML = "";
  if (!P) return;
  for (const f of P.files) {
    const b = document.createElement("button");
    b.className = "tab"; b.dataset.kind = kindOf(f.name); b.setAttribute("aria-current", String(f.name === P.active));
    b.innerHTML = `<span class="dot"></span>${esc(f.name)}`;
    b.onclick = () => (f.name === P.active ? fileMenu(f.name) : (saveNow(), showFile(f.name)));
    box.appendChild(b);
  }
  const plus = document.createElement("button"); plus.className = "tab plus"; plus.textContent = "+"; plus.setAttribute("aria-label", "קובץ חדש"); plus.onclick = newFile;
  box.appendChild(plus);
  const cur = box.querySelector('[aria-current="true"]'); if (cur) cur.scrollIntoView({ block: "nearest", inline: "nearest" });
}
function scheduleSave() { clearTimeout(saveT); saveT = setTimeout(saveNow, 600); }
async function saveNow() {
  clearTimeout(saveT);
  if (!P) return;
  for (const name of dirty) { const f = fileOf(name), d = docs.get(name); if (f && d) f.content = d.getValue(); }
  dirty.clear();
  P.updated = Date.now();
  try { await DB.put(P); } catch (e) { toast("השמירה בטלפון נכשלה: " + (e && e.message || e)); }
}
addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") saveNow(); });
addEventListener("pagehide", () => saveNow());
/** Puts new text into a file; when it is open, through the editor so undo works and the view stays put. */
function setFileText(name, text) {
  const f = fileOf(name); if (!f) return;
  const d = docs.get(name);
  if (d) {
    const old = d.getValue();
    if (old === text) return;
    let a = 0; const max = Math.min(old.length, text.length);
    while (a < max && old.charCodeAt(a) === text.charCodeAt(a)) a++;
    let b = 0;
    while (b < max - a && old.charCodeAt(old.length - 1 - b) === text.charCodeAt(text.length - 1 - b)) b++;
    d.replaceRange(text.slice(a, text.length - b), d.posFromIndex(a), d.posFromIndex(old.length - b), "+ai");
  } else { f.content = text; }
  dirty.add(name);
}
function flashLines(name, from, to) {
  const d = docs.get(name); if (!d) return;
  const marks = [];
  for (let l = from; l <= to && l <= d.lastLine(); l++) { d.addLineClass(l, "background", "cm-flash"); marks.push(l); }
  setTimeout(() => marks.forEach((l) => d.removeLineClass(l, "background", "cm-flash")), 2600);
}
function revealLine(line) {
  cm.setCursor({ line, ch: 0 });
  const y = cm.charCoords({ line, ch: 0 }, "local").top;
  cm.scrollTo(null, Math.max(0, y - cm.getScrollInfo().clientHeight / 3));
}

/* ---------- symbol keys (phones have no braces or Tab on the first keyboard page) ---------- */
(function keys() {
  const K = [["⇥", "tab", "w"], ["{", "{"], ["}", "}"], ["(", "("], [")", ")"], ["[", "["], ["]", "]"], [";", ";"], [":", ":"], ["=", "="],
    ['"', '"'], ["'", "'"], ["<", "<"], [">", ">"], ["/", "/"], ["+", "+"], ["-", "-"], ["*", "*"], ["_", "_"], ["!", "!"], ["&", "&"], ["|", "|"],
    [",", ","], [".", "."], ["#", "#"], ["$", "$"], ["%", "%"], ["`", "`"], ["\\", "\\"],
    ["undo", "undo", "w"], ["redo", "redo", "w"], ["◀", "left", "w"], ["▶", "right", "w"]];
  const box = $("keys");
  for (const [label, val, cls] of K) {
    const b = document.createElement("button"); b.type = "button"; if (cls) b.className = cls;
    if (val === "undo") b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>';
    else if (val === "redo") b.innerHTML = '<svg viewBox="0 0 24 24"><path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/></svg>';
    else b.textContent = label;
    b.setAttribute("aria-label", val === "undo" ? "ביטול פעולה" : val === "redo" ? "חזרה על פעולה" : val === "tab" ? "Tab" : label);
    let x0 = 0, y0 = 0;
    b.addEventListener("pointerdown", (e) => { e.preventDefault(); x0 = e.clientX; y0 = e.clientY; });
    b.addEventListener("pointerup", (e) => {
      if (Math.abs(e.clientX - x0) > 10 || Math.abs(e.clientY - y0) > 10) return;   // it was a swipe along the row
      const f = activeFile(); if (!f || f.data) return;
      if (val === "undo") cm.undo(); else if (val === "redo") cm.redo();
      else if (val === "left") cm.execCommand("goCharLeft"); else if (val === "right") cm.execCommand("goCharRight");
      else if (val === "tab") cm.execCommand(cm.somethingSelected() ? "indentMore" : "insertSoftTab");
      else cm.replaceSelection(val, "end");
      cm.focus();
    });
    box.appendChild(b);
  }
})();

/* ---------- find in code ---------- */
let findMarks = [], findHits = [], findAt = -1;
function openFind() {
  $("findBar").hidden = false; $("findIn").focus(); $("findIn").select(); doFind();
}
function clearFind() { findMarks.forEach((m) => m.clear()); findMarks = []; findHits = []; findAt = -1; $("findCount").textContent = ""; }
function doFind() {
  clearFind();
  const q = $("findIn").value; if (!q) return;
  const cur = cm.getSearchCursor(q, { line: 0, ch: 0 }, { caseFold: true });
  while (cur.findNext() && findHits.length < 5000) { findHits.push({ from: cur.from(), to: cur.to() }); if (findMarks.length < 1500) findMarks.push(cm.markText(cur.from(), cur.to(), { className: "cm-hit" })); }
  $("findCount").textContent = findHits.length ? "0/" + findHits.length : "0";
  if (findHits.length) findStep(1, true);
}
function findStep(dir, first) {
  if (!findHits.length) return;
  if (first) { const c = cm.getCursor(); findAt = findHits.findIndex((h) => CodeMirror.cmpPos(h.from, c) >= 0); if (findAt < 0) findAt = 0; }
  else findAt = (findAt + dir + findHits.length) % findHits.length;
  const h = findHits[findAt]; cm.setSelection(h.from, h.to); cm.scrollIntoView({ from: h.from, to: h.to }, 120);
  $("findCount").textContent = (findAt + 1) + "/" + findHits.length;
}
$("findIn").addEventListener("input", doFind);
$("findIn").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); findStep(e.shiftKey ? -1 : 1); } if (e.key === "Escape") closeFind(); });
$("findNext").onclick = () => findStep(1); $("findPrev").onclick = () => findStep(-1);
function closeFind() { clearFind(); $("findBar").hidden = true; }
$("findX").onclick = closeFind;

/* ---------- projects ---------- */
const TEMPLATES = {
  web: {
    name: "אתר חדש", files: [
      { name: "index.html", content: '<!doctype html>\n<html lang="he" dir="rtl">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width,initial-scale=1">\n  <title>האתר שלי</title>\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <h1>שלום עולם</h1>\n  <button id="btn">לחץ עליי</button>\n  <script src="script.js"></script>\n</body>\n</html>\n' },
      { name: "style.css", content: "body {\n  font-family: system-ui, sans-serif;\n  padding: 24px;\n}\n\nbutton {\n  font-size: 18px;\n  padding: 10px 18px;\n  border-radius: 10px;\n}\n" },
      { name: "script.js", content: 'document.getElementById("btn").addEventListener("click", () => {\n  console.log("לחצת!");\n  alert("שלום!");\n});\n' },
    ],
  },
  js: { name: "JavaScript חדש", files: [{ name: "main.js", content: 'const name = "AIM";\nconsole.log(`שלום, ${name}!`);\n\nfor (let i = 1; i <= 5; i++) {\n  console.log(i, "×", i, "=", i * i);\n}\n' }] },
  py: { name: "Python חדש", files: [{ name: "main.py", content: 'name = input("מה השם שלך? ")\nprint(f"שלום, {name}!")\n\nfor i in range(1, 6):\n    print(i, "x", i, "=", i * i)\n' }] },
};
async function sampleProject() {
  let html = "";
  try { html = await (await fetch("samples/snake.html")).text(); } catch (e) { html = TEMPLATES.web.files[0].content; }
  return { name: "משחק נחש (דוגמה)", files: [{ name: "index.html", content: html }] };
}
function newProjectObj(t) {
  const now = Date.now();
  return { id: uid(), name: t.name, files: t.files.map((f) => ({ ...f })), active: t.files[0] ? t.files[0].name : "", chat: [], storage: {}, created: now, updated: now };
}
async function openProject(p) {
  await saveNow();
  P = p; docs.clear(); dirty.clear();
  P.chat = P.chat || []; P.storage = P.storage || {};
  LS.set("last", P.id);
  $("pname").textContent = P.name;
  document.title = P.name + " · AIM Run";
  closeFind();
  showFile(fileOf(P.active) ? P.active : (P.files[0] ? P.files[0].name : ""));
  chatRendered = null;
}
async function renderProjects() {
  const list = (await DB.all()).sort((a, b) => b.updated - a.updated);
  const box = $("plist"); box.innerHTML = "";
  if (!list.length) { box.innerHTML = '<p class="hint">אין עדיין פרויקטים.</p>'; return; }
  for (const p of list) {
    const row = document.createElement("div"); row.className = "prow";
    const when = new Date(p.updated).toLocaleString("he-IL", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" });
    row.innerHTML = `<button class="pcard" aria-current="${P && P.id === p.id}"><b dir="auto">${esc(p.name)}</b><span>${p.files.length} ${p.files.length === 1 ? "קובץ" : "קבצים"} · ${esc(when)} · <bdi dir="ltr">${esc(p.files.slice(0, 3).map((f) => f.name).join(", "))}</bdi></span></button><button class="pmore" aria-label="אפשרויות"><svg viewBox="0 0 24 24"><circle cx="12" cy="5.5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="18.5" r="1.6"/></svg></button>`;
    row.querySelector(".pcard").onclick = async () => { if (!P || P.id !== p.id) await openProject(await DB.get(p.id)); closeSheet("projSheet"); };
    row.querySelector(".pmore").onclick = () => projectMenu(p.id);
    box.appendChild(row);
  }
}
async function projectMenu(id) {
  const p = id === (P && P.id) ? P : await DB.get(id);
  const v = await choose(p.name, [{ label: "שינוי שם", value: "ren" }, { label: "שכפול", value: "dup" }, { label: "שיתוף / שמירה כ-ZIP", value: "zip" }, { label: "מחיקה", value: "del", cls: "warn" }]);
  if (v === "ren") {
    const n = await ask("שם חדש לפרויקט:", p.name); if (!n) return;
    p.name = n; if (P && P.id === p.id) { $("pname").textContent = n; await saveNow(); } else await DB.put(p);
  } else if (v === "dup") {
    if (P && P.id === p.id) await saveNow();
    const src = await DB.get(p.id);
    const c = { ...src, id: uid(), name: src.name + " (עותק)", chat: [], created: Date.now(), updated: Date.now() };
    await DB.put(c);
  } else if (v === "zip") {
    if (P && P.id === p.id) await saveNow();
    await exportZip(await DB.get(p.id));
  } else if (v === "del") {
    if (!(await confirmBox(`למחוק את "${p.name}"? אי אפשר לבטל את זה.`, "מחיקה", true))) return;
    await DB.del(p.id);
    if (P && P.id === p.id) {
      P = null;
      const rest = (await DB.all()).sort((a, b) => b.updated - a.updated);
      if (rest.length) await openProject(rest[0]); else { const s = newProjectObj(await sampleProject()); await DB.put(s); await openProject(s); }
    }
  }
  renderProjects();
}
$("projBtn").onclick = () => { saveNow(); renderProjects(); openSheet("projSheet"); };
$("whoBtn").onclick = () => P && projectMenu(P.id);
$("projNew").onclick = async () => {
  const v = await choose("איזה פרויקט?", [{ label: "אתר (HTML + CSS + JavaScript)", value: "web" }, { label: "JavaScript", value: "js" }, { label: "Python", value: "py" }, { label: "משחק לדוגמה (נחש)", value: "snake" }, { label: "ריק", value: "empty" }]);
  if (!v) return;
  const t = v === "snake" ? await sampleProject() : v === "empty" ? { name: "פרויקט חדש", files: [] } : TEMPLATES[v];
  const n = await ask("שם הפרויקט:", t.name, "יצירה"); if (!n) return;
  const p = newProjectObj({ ...t, name: n });
  await DB.put(p); await openProject(p); closeSheet("projSheet");
};
$("projImport").onclick = () => pickFiles("newproj");

/* ---------- files: new, rename, delete, import, export ---------- */
async function newFile() {
  if (!P) return;
  const n = cleanName(await ask("שם הקובץ (למשל index.html, style.css, game.js, main.py):", "", "יצירה") || "");
  if (!n) return;
  if (fileOf(n)) { toast("כבר יש קובץ בשם הזה"); return; }
  await saveNow();
  P.files.push({ name: n, content: "" });
  await DB.put(P); showFile(n); cm.focus();
}
async function fileMenu(name) {
  const f = fileOf(name); if (!f) return;
  const v = await choose(name, [{ label: "שינוי שם", value: "ren" }, { label: "שכפול", value: "dup" }, { label: "העתקת כל הקוד", value: "copy" }, { label: "מחיקת הקובץ", value: "del", cls: "warn" }]);
  if (v === "ren") {
    const n = cleanName(await ask("שם חדש:", name) || ""); if (!n || n === name) return;
    if (fileOf(n)) { toast("כבר יש קובץ בשם הזה"); return; }
    await saveNow();
    docs.delete(name); f.name = n;   // opened fresh, so the colours follow the new name
    P.active = n; await DB.put(P); showFile(n);
  } else if (v === "dup") {
    await saveNow();
    let n = name.replace(/(\.[^.]+)?$/, "-copy$1"); while (fileOf(n)) n = n.replace(/(\.[^.]+)?$/, "-copy$1");
    P.files.push({ ...f, name: n }); await DB.put(P); showFile(n);
  } else if (v === "copy") {
    await saveNow(); await copyText(f.content || ""); toast("הקוד הועתק");
  } else if (v === "del") {
    if (!(await confirmBox(`למחוק את ${name}?`, "מחיקה", true))) return;
    await saveNow();
    P.files = P.files.filter((x) => x !== f); docs.delete(name);
    await DB.put(P); showFile(P.files[0] ? P.files[0].name : "");
  }
}
let pickMode = "add";
function pickFiles(mode) { pickMode = mode; $("fileIn").value = ""; $("fileIn").click(); }
const readAsDataURL = (file) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(file); });
async function filesFromPicked(list) {
  const out = [];
  for (const file of list) {
    if (/\.zip$/i.test(file.name) && window.JSZip) {
      const zip = await JSZip.loadAsync(file);
      const names = Object.keys(zip.files).filter((n) => !zip.files[n].dir && !/(^|\/)(__MACOSX|\.DS_Store|node_modules|\.git)(\/|$)/.test(n));
      const top = names.length && names.every((n) => n.includes("/") && n.split("/")[0] === names[0].split("/")[0]) ? names[0].split("/")[0] + "/" : "";
      for (const n of names) {
        const name = cleanName(top ? n.slice(top.length) : n); if (!name) continue;
        if (BINARY_EXT.test(name)) out.push({ name, data: "data:application/octet-stream;base64," + (await zip.files[n].async("base64")) });
        else out.push({ name, content: (await zip.files[n].async("string")).replace(/\r\n?/g, "\n") });
      }
      continue;
    }
    const name = cleanName(file.name);
    if (BINARY_EXT.test(name) || (file.type && !/^text\/|json|javascript|xml|svg/.test(file.type) && file.size > 0 && !modeFor(name))) out.push({ name, data: await readAsDataURL(file) });
    else out.push({ name, content: (await file.text()).replace(/\r\n?/g, "\n") });
  }
  return out;
}
$("fileIn").addEventListener("change", async () => {
  const list = [...$("fileIn").files]; if (!list.length) return;
  let files;
  try { files = await filesFromPicked(list); } catch (e) { toast("לא הצלחתי לקרוא את הקבצים"); return; }
  if (!files.length) { toast("לא נמצאו קבצים"); return; }
  if (pickMode === "newproj") {
    const base = list.length === 1 ? list[0].name.replace(/\.[^.]+$/, "") : "פרויקט מיובא";
    const p = newProjectObj({ name: base, files });
    const entry = files.find((f) => /(^|\/)index\.html?$/i.test(f.name)) || files.find((f) => !f.data);
    if (entry) p.active = entry.name;
    await DB.put(p); await openProject(p); closeSheet("projSheet");
    toast(`יובאו ${files.length} קבצים`);
    return;
  }
  await saveNow();
  const clash = files.filter((f) => fileOf(f.name));
  if (clash.length && !(await confirmBox(`${clash.length === 1 ? "הקובץ " + clash[0].name + " כבר קיים" : clash.length + " קבצים כבר קיימים"}. להחליף?`, "החלפה"))) return;
  for (const nf of files) {
    const old = fileOf(nf.name);
    if (old) { Object.assign(old, nf); if (!nf.data) { delete old.data; docs.delete(nf.name); } }
    else P.files.push(nf);
  }
  await DB.put(P); showFile(files[0].name);
  toast(`יובאו ${files.length} קבצים`);
});
function b64ToBytes(dataUrl) { const b = atob(String(dataUrl).split(",")[1] || ""); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
async function exportZip(p) {
  if (!window.JSZip) { toast("רגע, עוד נטען…"); return; }
  const zip = new JSZip();
  for (const f of p.files) zip.file(f.name, f.data ? b64ToBytes(f.data) : (f.content || ""));
  const blob = await zip.generateAsync({ type: "blob" });
  const name = (p.name.replace(/[\\/:*?"<>|]+/g, " ").trim() || "project") + ".zip";
  await shareBlob(blob, name, "application/zip");
}
async function shareBlob(blob, name, type) {
  const file = new File([blob], name, { type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e && e.name === "AbortError") return; }
  }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}
async function exportMenu() {
  await saveNow();
  const f = activeFile();
  const v = await choose("מה לשתף?", [{ label: "כל הפרויקט (ZIP)", value: "zip" }, ...(f && !f.data ? [{ label: "רק " + f.name, value: "file" }, { label: "העתקת הקוד של " + f.name, value: "copy" }] : [])]);
  if (v === "zip") await exportZip(P);
  else if (v === "file") await shareBlob(new Blob([f.content], { type: "text/plain" }), f.name, "text/plain");
  else if (v === "copy") { await copyText(f.content); toast("הקוד הועתק"); }
}

/* ---------- the ⋯ menu ---------- */
$("moreBtn").onclick = (e) => { e.stopPropagation(); $("wrapLbl").textContent = cm.getOption("lineWrapping") ? "בלי גלישת שורות" : "גלישת שורות"; $("moreMenu").hidden = !$("moreMenu").hidden; };
document.addEventListener("click", (e) => { if (!$("moreMenu").hidden && !e.target.closest("#moreMenu")) $("moreMenu").hidden = true; });
$("moreMenu").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-act]"); if (!b) return;
  $("moreMenu").hidden = true;
  const act = b.dataset.act;
  if (act === "find") openFind();
  else if (act === "goto") {
    const n = parseInt(await ask(`מעבר לשורה (1–${cm.lineCount()}):`, "", "מעבר") || "", 10);
    if (n >= 1) { const l = Math.min(n, cm.lineCount()) - 1; revealLine(l); flashLines(P.active, l, l); cm.focus(); }
  } else if (act === "wrap") { const w = !cm.getOption("lineWrapping"); cm.setOption("lineWrapping", w); LS.set("wrap2", w); }
  else if (act === "format") {
    const f = activeFile(); if (!f || f.data) return;
    if (extOf(f.name) === "py") { toast("בפייתון ההזחה היא חלק מהקוד — לא משנים אותה אוטומטית"); return; }
    const from = cm.somethingSelected() ? cm.getCursor("from").line : 0, to = cm.somethingSelected() ? cm.getCursor("to").line : cm.lastLine();
    cm.operation(() => { for (let l = from; l <= to; l++) cm.indentLine(l, "smart"); });
    toast("ההזחות יושרו (אפשר לבטל עם ↶)");
  } else if (act === "newfile") newFile();
  else if (act === "import") pickFiles("add");
  else if (act === "export") exportMenu();
  else if (act === "settings") { paintSettings(); openSheet("setSheet"); }
});

/* ======================================================================================================
   RUN: HTML/CSS/JS in a sandboxed frame (no access to the app or the sign-in), Python in Pyodide
   ====================================================================================================== */
let runFrame = null, pyWorker = null, runKind = "", runStarted = 0, runTick = null, conCount = 0, conErrors = 0;
const PY_URL = "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/";
function setRunState(txt, cls) { const s = $("runState"); s.textContent = txt; s.className = "rstate" + (cls ? " " + cls : ""); }
function runTab(tab) {
  document.querySelectorAll("#runTabs button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.tab === tab)));
  $("runView").hidden = tab !== "view"; $("runCon").hidden = tab !== "con";
}
document.querySelectorAll("#runTabs button").forEach((b) => { b.onclick = () => runTab(b.dataset.tab); });
function conClear() { $("conLog").innerHTML = ""; conCount = 0; conErrors = 0; paintConCount(); }
function paintConCount() { const c = $("conCount"); c.textContent = conCount ? String(conCount) : ""; c.classList.toggle("bad", conErrors > 0); }
function conAdd(kind, text) {
  const log = $("conLog");
  if (kind === "clear") { conClear(); return; }
  if (kind === "out") {   // program output (Python print): one block that keeps growing
    let last = log.lastElementChild;
    if (!last || !last.classList.contains("out")) { last = document.createElement("div"); last.className = "l out"; log.appendChild(last); conCount++; }
    last.textContent += text;
  } else {
    const d = document.createElement("div"); d.className = "l " + kind; d.textContent = text; log.appendChild(d);
    if (kind !== "sys") conCount++;
    if (kind === "error") conErrors++;
  }
  if (log.childElementCount > 3000) log.firstElementChild.remove();
  paintConCount();
  log.scrollTop = log.scrollHeight;
}
function stopRun() {
  clearInterval(runTick); runTick = null;
  if (runFrame) { runFrame.remove(); runFrame = null; }
  if (pyWorker && runKind === "py" && pyBusy) { pyWorker.terminate(); pyWorker = null; pyBusy = false; conAdd("sys", "■ נעצר"); }
}
function startClock(label) {
  runStarted = performance.now(); clearInterval(runTick);
  const paint = () => setRunState(label + " " + fmtTime(performance.now() - runStarted));
  paint(); runTick = setInterval(paint, 500);
}
const fmtTime = (ms) => ms < 1000 ? Math.round(ms) + "ms" : ms < 60000 ? (ms / 1000).toFixed(1) + "s" : Math.floor(ms / 60000) + ":" + String(Math.floor(ms / 1000) % 60).padStart(2, "0");

async function runProject() {
  if (!P) return;
  await saveNow();
  const f = activeFile();
  const htmls = P.files.filter((x) => kindOf(x.name) === "html");
  let mode, entry;
  // no known ending (or .txt): the code itself tells what it is — HTML, JavaScript or Python
  const guess = f && kindOf(f.name) === "other" && !LANG_NAME[extOf(f.name)] && !f.data ? sniffCode(f.content) : null;
  if (guess && ["html", "js", "py"].includes(guess.kind)) {
    const run = { ...f, content: stripFences(f.content) };
    if (f === activeFile() && cm.getOption("mode") !== SNIFF_MODE[guess.kind]) cm.setOption("mode", SNIFF_MODE[guess.kind]);
    openRunSheet(f.name);
    if (guess.kind === "py") runPython(run); else runWeb(run, guess.kind === "js");
    return;
  }
  if (f && kindOf(f.name) === "py") { mode = "py"; entry = f; }
  else if (f && kindOf(f.name) === "html") { mode = "web"; entry = f; }
  else if (f && ["css", "js"].includes(kindOf(f.name)) && htmls.length && !/\.(json|ts|tsx)$/i.test(f.name)) {
    mode = "web"; entry = htmls.find((h) => /(^|\/)index\.html?$/i.test(h.name)) || htmls[0];
    // a .js that no page uses runs on its own
    if (kindOf(f.name) === "js" && !htmls.some((h) => (h.content || "").includes(f.name.split("/").pop()))) { mode = "js"; entry = f; }
  }
  else if (f && /\.(m?js|cjs)$/i.test(f.name)) { mode = "js"; entry = f; }
  else if (!f && htmls.length) { mode = "web"; entry = htmls[0]; }
  else {
    const e = f ? extOf(f.name) : "";
    openRunSheet(f ? f.name : "");
    runTab("view");
    const lang = f && (LANG_NAME[e] || (guess && guess.lang));
    $("runView").innerHTML = `<div class="msg">${lang ? `קוד ${esc(lang)} ירוץ על המק — את זה נוסיף בשלב הבא.<br>כרגע רצים בטלפון: HTML, CSS, JavaScript ו-Python.` : guess && guess.kind === "css" ? "זה קוד CSS (עיצוב) — אין לו מה להציג לבד. הוסף אותו לדף HTML." : "לא זיהיתי פה קוד שאפשר להריץ. הדבק קוד HTML, JavaScript או Python ולחץ הרצה."}</div>`;
    setRunState("");
    return;
  }
  openRunSheet(entry.name);
  if (mode === "py") runPython(entry);
  else runWeb(entry, mode === "js");
}
function openRunSheet(title) {
  $("runTitle").textContent = title ? "הרצה · " + title : "הרצה";
  conClear(); $("runView").innerHTML = ""; $("stdinBox").hidden = true;
  openSheet("runSheet");
}
$("runBtn").onclick = () => runProject();
$("runAgain").onclick = () => { stopRun(); runProject(); };
$("runStop").onclick = () => { stopRun(); setRunState("נעצר"); };

// ---- web ----
const fileMap = () => { const m = new Map(); for (const f of P.files) m.set(normPath(f.name).toLowerCase(), f); return m; };
function resolvePath(from, rel) {
  rel = normPath(rel);
  if (/^(https?:|data:|blob:|\/\/)/i.test(rel)) return null;
  const base = from.includes("/") ? from.slice(0, from.lastIndexOf("/") + 1) : "";
  const parts = (base + rel).split("/"); const out = [];
  for (const p of parts) { if (p === "..") out.pop(); else if (p && p !== ".") out.push(p); }
  return out.join("/");
}
function utf8b64(s) { const bytes = new TextEncoder().encode(s); let bin = ""; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(bin); }
function inlineAssets(text, fromName, map) {
  // project images, sounds and fonts → data: URLs wherever the code names them in quotes or url(...)
  for (const f of P.files) {
    if (!f.data) continue;
    const short = f.name.split("/").pop();
    for (const ref of new Set([f.name, "./" + f.name, "/" + f.name, short, "./" + short])) {
      if (!text.includes(ref)) continue;
      for (const [a, b] of [['"', '"'], ["'", "'"], ["(", ")"], ["`", "`"]]) text = text.split(a + ref + b).join(a + f.data + b);
    }
  }
  return text;
}
function rewriteImports(code, fromName, map, seen = new Set()) {
  return code.replace(/(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(["'])([^"']+)\2/g, (m, pre, q, spec) => {
    if (!/^\.{0,2}\//.test(spec) && !/\.m?js$/i.test(spec)) return m;
    const path = resolvePath(fromName, spec); if (!path) return m;
    const f = map.get(path.toLowerCase()); if (!f || f.data) return m;
    if (seen.has(path)) return m;
    const inner = rewriteImports(f.content || "", f.name, map, new Set([...seen, path]));
    return pre + q + "data:text/javascript;base64," + utf8b64(inlineAssets(inner, f.name, map)) + q;
  });
}
function bridgeScript() {
  // the project's other text files, so fetch("data.json") works inside the sandbox
  const files = {}; let total = 0;
  for (const f of P.files) {
    if (f.data || kindOf(f.name) === "html") continue;
    const c = f.content || ""; if (total + c.length > 3_000_000) continue; total += c.length;
    const e = extOf(f.name);
    files[normPath(f.name)] = { c, t: e === "json" ? "application/json" : e === "css" ? "text/css" : /m?js/.test(e) ? "text/javascript" : "text/plain" };
  }
  const store = JSON.stringify(P.storage || {}).replace(/<\/(script)/gi, "<\\/$1");
  return `<script>(function(){var S=function(k,a){try{parent.postMessage({__aimrun:1,k:k,a:a},"*")}catch(e){}};
function f(v,d){d=d||0;try{if(v===undefined)return"undefined";if(v===null)return"null";if(typeof v==="string")return v;if(typeof v==="function")return"ƒ "+(v.name||"")+"()";if(typeof v==="symbol"||typeof v==="bigint")return String(v)+(typeof v==="bigint"?"n":"");if(v instanceof Error)return(v.name+": "+v.message)+(v.stack?"\\n"+String(v.stack).split("\\n").slice(1,4).join("\\n"):"");if(typeof Element!=="undefined"&&v instanceof Element)return"<"+v.tagName.toLowerCase()+(v.id?"#"+v.id:"")+(v.className&&typeof v.className==="string"?"."+v.className.split(" ").join("."):"")+">";if(typeof v==="object"){var seen=new WeakSet();var s=JSON.stringify(v,function(k,x){if(typeof x==="object"&&x!==null){if(seen.has(x))return"[circular]";seen.add(x)}if(typeof x==="function")return"ƒ";if(typeof x==="bigint")return x+"n";if(x===undefined)return"undefined";return x},2);return s===undefined?String(v):s}return String(v)}catch(e){return String(v)}}
["log","info","warn","error","debug"].forEach(function(m){var o=console[m];console[m]=function(){var a=[].slice.call(arguments);S(m==="debug"?"log":m,a.map(function(x){return f(x)}).join(" "));try{o.apply(console,arguments)}catch(e){}}});
console.table=function(t){S("log",f(t))};console.clear=function(){S("clear","")};
addEventListener("error",function(e){if(e.target&&e.target!==window&&e.target.src){S("error","לא נטען: "+e.target.src);return}S("error",(e.message||"Error")+(e.lineno?"  (שורה "+e.lineno+")":""))},true);
addEventListener("unhandledrejection",function(e){S("error","Promise נכשל: "+f(e.reason))});
function mk(init,save){var d=Object.assign({},init||{});var st={getItem:function(k){k=String(k);return Object.prototype.hasOwnProperty.call(d,k)?d[k]:null},setItem:function(k,v){d[String(k)]=String(v);save&&S("ls",d)},removeItem:function(k){delete d[String(k)];save&&S("ls",d)},clear:function(){d={};save&&S("ls",d)},key:function(i){return Object.keys(d)[i]||null}};Object.defineProperty(st,"length",{get:function(){return Object.keys(d).length}});return st}
try{window.localStorage.length}catch(e){try{Object.defineProperty(window,"localStorage",{value:mk(${store},true),configurable:true})}catch(e2){}}
try{window.sessionStorage.length}catch(e){try{Object.defineProperty(window,"sessionStorage",{value:mk({},false),configurable:true})}catch(e2){}}
var FILES=${JSON.stringify(files).replace(/<\/(script)/gi, "<\\/$1")};var of=window.fetch;window.fetch=function(u,o){try{var s=String(u&&u.url||u).replace(/^\\.\\//,"").replace(/^\\//,"").replace(/[?#].*$/,"");if(Object.prototype.hasOwnProperty.call(FILES,s))return Promise.resolve(new Response(FILES[s].c,{status:200,headers:{"Content-Type":FILES[s].t}}))}catch(e){}return of.apply(this,arguments)};
})();<\/script>`;
}
function buildWeb(entry, jsOnly) {
  const map = fileMap();
  const safe = (code) => code.replace(/<\/script/gi, "<\\/script");
  if (jsOnly) {
    const module = /^\s*(import|export)\s/m.test(entry.content || "");
    const code = module ? rewriteImports(entry.content || "", entry.name, map) : entry.content || "";
    return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${bridgeScript()}<style>body{font-family:system-ui,sans-serif;padding:16px;color:#222}</style></head><body><script${module ? ' type="module"' : ""}>\n${safe(inlineAssets(code, entry.name, map))}\n<\/script></body></html>`;
  }
  let html = entry.content || "";
  html = html.replace(/<link\b[^>]*>/gi, (tag) => {
    if (!/\brel\s*=\s*["']?\s*stylesheet/i.test(tag)) return tag;
    const hm = tag.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    const href = hm && (hm[1] ?? hm[2] ?? hm[3]);
    const path = href && resolvePath(entry.name, href); const f = path && map.get(path.toLowerCase());
    if (!f || f.data) return tag;
    return `<style data-file="${esc(f.name)}">\n${inlineAssets(f.content || "", f.name, map).replace(/<\/style/gi, "<\\/style")}\n</style>`;
  });
  html = html.replace(/<script\b([^>]*?)\bsrc\s*=\s*(["']?)([^"'\s>]+)\2([^>]*)>\s*<\/script\s*>/gi, (m, a, q, src, b) => {
    const path = resolvePath(entry.name, src); const f = path && map.get(path.toLowerCase());
    if (!f || f.data) return m;
    const attrs = (a + " " + b).replace(/\s+/g, " ").trim();
    const isModule = /type\s*=\s*["']?module/i.test(attrs);
    const code = isModule ? rewriteImports(f.content || "", f.name, map) : f.content || "";
    return `<script ${attrs.replace(/\b(defer|async)\b/gi, "")} data-file="${esc(f.name)}">\n${safe(inlineAssets(code, f.name, map))}\n<\/script>`;
  });
  html = html.replace(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi, (m, a, code) =>
    /type\s*=\s*["']?module/i.test(a) && !/data-file=/.test(a) ? `<script${a}>${rewriteImports(code, entry.name, map)}<\/script>` : m);
  html = inlineAssets(html, entry.name, map);
  const bridge = bridgeScript();
  if (/<head[^>]*>/i.test(html)) html = html.replace(/<head[^>]*>/i, (h) => h + bridge);
  else if (/<html[^>]*>/i.test(html)) html = html.replace(/<html[^>]*>/i, (h) => h + "<head>" + bridge + "</head>");
  else html = bridge + html;
  if (!/<meta[^>]+viewport/i.test(html)) html = html.replace(bridge, () => '<meta name="viewport" content="width=device-width,initial-scale=1">' + bridge);
  return html;
}
let storageSaveT = null;
addEventListener("message", (e) => {
  if (!runFrame || e.source !== runFrame.contentWindow) return;
  const d = e.data; if (!d || d.__aimrun !== 1) return;
  if (d.k === "ready") return;
  if (d.k === "ls") { if (P) { P.storage = d.a || {}; clearTimeout(storageSaveT); storageSaveT = setTimeout(() => DB.put(P), 800); } return; }
  conAdd(d.k === "clear" ? "clear" : ["log", "info", "warn", "error"].includes(d.k) ? d.k : "log", String(d.a ?? ""));
});
function runWeb(entry, jsOnly) {
  runKind = "web";
  let html;
  try { html = buildWeb(entry, jsOnly); } catch (e) { conAdd("error", "לא הצלחתי להכין את ההרצה: " + (e && e.message || e)); runTab("con"); return; }
  const fr = document.createElement("iframe");
  // no allow-same-origin: the code cannot reach this app, its storage or the sign-in
  fr.setAttribute("sandbox", "allow-scripts allow-modals allow-forms allow-popups allow-pointer-lock allow-downloads");
  fr.setAttribute("allow", "fullscreen; autoplay; gamepad; accelerometer; gyroscope; clipboard-write");
  fr.setAttribute("title", "תוצאה");
  fr.srcdoc = html;
  runFrame = fr;
  $("runView").innerHTML = ""; $("runView").appendChild(fr);
  runTab(jsOnly ? "con" : "view");
  if (jsOnly) conAdd("sys", "▶ " + entry.name);
  setRunState("רץ", "ok");
  clearInterval(runTick);
}

// ---- python (Pyodide in a worker: Stop really stops it) ----
let pyBusy = false;
function runPython(entry) {
  runKind = "py";
  runTab("con");
  $("runView").innerHTML = '<div class="msg">תוכנית Python — התוצאה בלשונית "קונסול".</div>';
  const usesInput = /\binput\s*\(/.test(entry.content || "");
  $("stdinBox").hidden = !usesInput;
  if (usesInput) { const saved = (P.stdin || {})[entry.name]; if (saved !== undefined && !$("stdinIn").value) $("stdinIn").value = saved; }
  if (!pyWorker) { pyWorker = new Worker("py-worker.js"); pyWorker.onmessage = onPy; pyWorker.onerror = (e) => { conAdd("error", "Python נכשל: " + (e.message || "")); pyBusy = false; clearInterval(runTick); setRunState("שגיאה", "bad"); }; }
  pyBusy = true;
  conAdd("sys", "▶ " + entry.name);
  startClock("טוען Python…");
  const stdin = $("stdinIn").value;
  if (usesInput) { P.stdin = P.stdin || {}; P.stdin[entry.name] = stdin; scheduleSave(); }
  pyWorker.postMessage({
    type: "run", url: PY_URL, name: entry.name, code: entry.content || "", stdin,
    files: P.files.filter((f) => !f.data).map((f) => ({ name: normPath(f.name), content: f.content || "" })),
    bins: P.files.filter((f) => f.data).map((f) => ({ name: normPath(f.name), data: f.data })),
  });
}
function onPy(e) {
  const m = e.data;
  if (m.type === "status") { if (m.s === "running") startClock("רץ"); else if (m.s === "packages") setRunState("טוען ספריות…"); }
  else if (m.type === "out") conAdd("out", m.s + "\n");
  else if (m.type === "err") conAdd("error", m.s);
  else if (m.type === "sys") conAdd("sys", m.s);
  else if (m.type === "needinput") conAdd("sys", "התוכנית ביקשה עוד קלט (input). כתוב שורה לכל input() בתיבה למטה והרץ שוב.");
  else if (m.type === "done") { pyBusy = false; clearInterval(runTick); setRunState("הסתיים · " + fmtTime(m.ms), "ok"); }
  else if (m.type === "error") { pyBusy = false; clearInterval(runTick); conAdd("error", m.s); setRunState("שגיאה", "bad"); }
}

/* ======================================================================================================
   AIM's AI: sign-in (the AIM account) and calls to the `run` function on the Mac server
   ====================================================================================================== */
const Auth = {
  read() { try { const s = localStorage.getItem(SESSION_KEY); return s ? JSON.parse(s) : null; } catch (e) { return null; } },
  write(s) { try { if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s)); else localStorage.removeItem(SESSION_KEY); } catch (e) {} },
  async grant(type, body) {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=${type}`, { method: "POST", headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.access_token) { const e = new Error(r.status === 400 ? "bad-login" : "network"); e.status = r.status; throw e; }
    const s = { ...j, expires_at: j.expires_at ?? Math.floor(Date.now() / 1000) + (j.expires_in ?? 3600) };
    this.write(s); return s;
  },
  refreshing: null,
  async token() {
    const s = this.read(); if (!s || !s.access_token) return null;
    if ((s.expires_at || 0) * 1000 - Date.now() > 60_000) return s.access_token;
    this.refreshing = this.refreshing || this.grant("refresh_token", { refresh_token: s.refresh_token }).finally(() => { this.refreshing = null; });
    try { return (await this.refreshing).access_token; } catch (e) {
      if (e.status === 400 || e.status === 401) this.write(null);   // the refresh token is no longer valid: sign in again
      return null;
    }
  },
  email() { const s = this.read(); return s && s.user && s.user.email || ""; },
};
class AiError extends Error { constructor(code, msg) { super(msg || String(code)); this.code = code; } }
async function api(body, signal) {
  const t = await Auth.token(); if (!t) throw new AiError(401);
  let r;
  try {
    r = await fetch(`${SUPABASE_URL}/functions/v1/${FN}`, { method: "POST", signal, headers: { Authorization: `Bearer ${t}`, apikey: SUPABASE_KEY, "Content-Type": "application/json" }, body: JSON.stringify({ lang: "he", ...body }) });
  } catch (e) { if (e.name === "AbortError") throw e; throw new AiError(0, "network"); }
  return r;
}
async function apiJson(body, signal) {
  const r = await api(body, signal);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new AiError(r.status, j.error);
  return j;
}
async function apiStream(body, onPiece, signal) {
  const r = await api(body, signal);
  if (!r.ok) { const j = await r.json().catch(() => ({})); throw new AiError(r.status, j.error); }
  const reader = r.body.getReader(); const dec = new TextDecoder();
  let buf = "", end = null;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i); buf = buf.slice(i + 1);
      if (!line.trim()) continue;
      let o; try { o = JSON.parse(line); } catch (e) { continue; }
      if (o.t) onPiece(o.t);
      if (o.done) end = o;
      if (o.error) throw new AiError(503, o.error);
    }
  }
  if (!end) throw new AiError(502, "cut");
  return end;
}
function aiErrText(e) {
  if (e && e.name === "AbortError") return "נעצר.";
  const c = e && e.code;
  if (c === 401) return "צריך להיכנס לחשבון AIM.";
  if (c === 403) return "החשבון הזה הוא לא של הבעלים של AIM.";
  if (c === 413) return "הקוד גדול מדי לשליחה אחת.";
  if (c === 0) return "אין חיבור לשרת של AIM (המק). בדוק אינטרנט ונסה שוב.";
  return "ה-AI לא ענה הפעם. נסה שוב בעוד רגע.";
}

/* ---------- edit blocks in an answer ---------- */
/** Splits an answer into text parts and edits. While it is still being written, an unfinished block shows as "writing". */
function parseAnswer(text, final) {
  // models sometimes wrap a block in ``` fences: drop a fence line right before a block or right after one
  text = String(text || "").replace(/^[ \t]*```[\w+-]*[ \t]*\n(?=<<<<<<<[ \t]*(SEARCH|FILE)\b)/gm, "")
    .replace(/^(>>>>>>>[ \t]*(?:REPLACE|END)[^\n]*)\n[ \t]*```[ \t]*(?=\n|$)/gm, "$1");
  const segs = []; let pos = 0;
  const startRe = /(^|\n)<<<<<<<[ \t]*(SEARCH|FILE)\b[ \t]*([^\n]*)\n/g;
  let m;
  while ((m = startRe.exec(text))) {
    const head = m.index + m[1].length;
    const kind = m[2] === "FILE" ? "file" : "search";
    const file = normPath(m[3].replace(/^[`*]+|[`*]+$/g, "").trim());
    const bodyStart = startRe.lastIndex;
    let before = text.slice(pos, head);
    if (kind === "search") {
      const mid = text.slice(bodyStart).search(/(^|\n)=======[ \t]*\n/);
      const midAbs = mid < 0 ? -1 : bodyStart + mid + (text[bodyStart + mid] === "\n" ? 1 : 0);
      const endRel = midAbs < 0 ? -1 : text.slice(midAbs).search(/\n?>>>>>>>[ \t]*REPLACE[^\n]*/);
      if (midAbs < 0 || endRel < 0) {
        if (!final) { pushText(segs, before); segs.push({ type: "writing", file }); return segs; }
        break;
      }
      const search = text.slice(bodyStart, midAbs).replace(/\n$/, "");
      const afterMid = text.indexOf("\n", midAbs) + 1;
      const endAbs = midAbs + endRel;
      const replace = afterMid > endAbs ? "" : text.slice(afterMid, endAbs).replace(/^\n/, "");
      const endLine = text.slice(endAbs).match(/\n?>>>>>>>[ \t]*REPLACE[^\n]*/)[0];
      pushText(segs, before);
      segs.push({ type: "edit", kind, file, search: search === "\n" ? "" : search, replace });
      pos = endAbs + endLine.length; startRe.lastIndex = pos;
    } else {
      const endRel = text.slice(bodyStart).search(/(^|\n)>>>>>>>[ \t]*END[^\n]*/);
      if (endRel < 0) { if (!final) { pushText(segs, before); segs.push({ type: "writing", file }); return segs; } break; }
      const endAbs = bodyStart + endRel;
      const endLine = text.slice(endAbs).match(/(^|\n)>>>>>>>[ \t]*END[^\n]*/)[0];
      pushText(segs, before);
      segs.push({ type: "edit", kind, file, search: "", replace: text.slice(bodyStart, endAbs) });
      pos = endAbs + endLine.length; startRe.lastIndex = pos;
    }
  }
  pushText(segs, text.slice(pos));
  return segs;
}
function pushText(segs, t) { if (t.trim()) segs.push({ type: "text", s: t }); }
/** Where does `search` sit in `content`? Exact first, then ignoring trailing spaces, then ignoring indentation. */
function locate(content, search) {
  if (!search) return null;
  // 1. exactly, as whole lines
  for (let i = content.indexOf(search); i >= 0; i = content.indexOf(search, i + 1)) {
    const j = i + search.length;
    if ((i === 0 || content[i - 1] === "\n") && (j === content.length || content[j] === "\n" || search.endsWith("\n"))) return { start: i, end: j, indentFix: null };
  }
  const exact = loose(content, search);
  if (exact) return exact;
  // 3. last: exactly, inside a line
  const i = content.indexOf(search);
  return i >= 0 ? { start: i, end: i + search.length, indentFix: null } : null;
}
/** 2. line by line, ignoring trailing spaces, then indentation, then all spacing */
function loose(content, search) {
  const cl = content.split("\n");
  let sl = search.split("\n");
  while (sl.length && !sl[0].trim()) sl.shift();
  while (sl.length && !sl[sl.length - 1].trim()) sl.pop();
  if (!sl.length) return null;
  const offsets = []; let o = 0; for (const l of cl) { offsets.push(o); o += l.length + 1; }
  const tries = [(s) => s.replace(/\s+$/, ""), (s) => s.trim(), (s) => s.replace(/\s+/g, " ").trim()];
  for (let t = 0; t < tries.length; t++) {
    const norm = tries[t], sn = sl.map(norm);
    for (let k = 0; k + sn.length <= cl.length; k++) {
      let ok = true;
      for (let j = 0; j < sn.length; j++) if (norm(cl[k + j]) !== sn[j]) { ok = false; break; }
      if (!ok) continue;
      const last = k + sn.length - 1;
      const ind = (s) => (s.match(/^[ \t]*/) || [""])[0];
      const fi = sl.findIndex((s) => s.trim());
      return { start: offsets[k], end: offsets[last] + cl[last].length, indentFix: t > 0 ? { from: ind(sl[fi]), to: ind(cl[k + fi]) } : null };
    }
  }
  return null;
}
function reindent(text, fix) {
  if (!fix || fix.from === fix.to) return text;
  return text.split("\n").map((l) => (l.startsWith(fix.from) ? fix.to + l.slice(fix.from.length) : l.trim() ? fix.to + l.replace(/^[ \t]*/, "") : l)).join("\n");
}
/** Finds the project file an edit names (exact, then by its last part, then the open file when there is no name). */
function targetName(name, files) {
  if (!name) return P.active || (files[0] && files[0].name) || "";
  const n = normPath(name).toLowerCase();
  const exact = files.find((f) => normPath(f.name).toLowerCase() === n); if (exact) return exact.name;
  const short = n.split("/").pop();
  const byShort = files.filter((f) => normPath(f.name).toLowerCase().split("/").pop() === short);
  if (byShort.length === 1) return byShort[0].name;
  return normPath(name);
}
/** Works out every edit of an answer on a copy of the files: what changes, where, and what failed. */
function planEdits(edits) {
  const texts = new Map(); for (const f of P.files) if (!f.data) texts.set(f.name, docs.get(f.name) ? docs.get(f.name).getValue() : f.content || "");
  const files = P.files.map((f) => ({ name: f.name }));
  const results = [];
  for (const e of edits) {
    const name = targetName(e.file, files);
    const before = texts.has(name) ? texts.get(name) : null;
    let after = null, line = 0, ok = true, why = "";
    if (e.kind === "file" || (!e.search.trim() && before === null)) {
      after = e.replace.replace(/\n?$/, "\n");
      if (before === null) files.push({ name });
    } else if (before === null) { ok = false; why = "אין קובץ בשם הזה"; }
    else if (!e.search.trim()) { after = before.replace(/\n?$/, "\n") + e.replace.replace(/\n?$/, "\n"); line = before.split("\n").length; }
    else {
      const at = locate(before, e.search);
      if (!at) { ok = false; why = "לא מצאתי את המקום בקוד"; }
      else {
        after = before.slice(0, at.start) + reindent(e.replace, at.indentFix) + before.slice(at.end);
        line = before.slice(0, at.start).split("\n").length;
      }
    }
    if (ok) texts.set(name, after);
    results.push({ ...e, name, ok, why, line, before, after, created: before === null && ok });
  }
  return { results, texts };
}

/* ---------- line diff for the change cards ---------- */
function diffLines(a, b) {
  const A = a.split("\n"), B = b.split("\n");
  let s = 0; while (s < A.length && s < B.length && A[s] === B[s]) s++;
  let e = 0; while (e < A.length - s && e < B.length - s && A[A.length - 1 - e] === B[B.length - 1 - e]) e++;
  const a2 = A.slice(s, A.length - e), b2 = B.slice(s, B.length - e);
  const ops = [];
  if (a2.length * b2.length > 2_500_000) { a2.forEach((l) => ops.push(["d", l])); b2.forEach((l) => ops.push(["a", l])); }
  else {
    const n = a2.length, m = b2.length, L = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a2[i] === b2[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    let i = 0, j = 0;
    while (i < n || j < m) {
      if (i < n && j < m && a2[i] === b2[j]) { ops.push(["c", a2[i]]); i++; j++; }
      else if (j < m && (i >= n || L[i][j + 1] >= L[i + 1][j])) { ops.push(["a", b2[j]]); j++; }
      else { ops.push(["d", a2[i]]); i++; }
    }
  }
  return { start: s, A, B, ops, tail: e };
}
function diffHtml(before, after, ctx = 3, maxRows = 400) {
  const d = diffLines(before ?? "", after ?? "");
  const rows = [];
  const add = d.ops.filter((o) => o[0] === "a").length, del = d.ops.filter((o) => o[0] === "d").length;
  const pre = d.A.slice(Math.max(0, d.start - ctx), d.start);
  let ln = Math.max(0, d.start - ctx) + 1;
  if (d.start - ctx > 0) rows.push('<div class="gap">⋯</div>');
  for (const l of pre) rows.push(`<div class="c"><span class="n">${ln++}</span>${esc(l)}</div>`);
  let nl = ln;
  for (const [k, l] of d.ops) {
    if (rows.length > maxRows) { rows.push('<div class="gap">⋯ (עוד שינויים)</div>'); break; }
    if (k === "a") { rows.push(`<div class="a"><span class="n">${nl++}</span>${esc(l)}</div>`); }
    else if (k === "d") { rows.push(`<div class="d"><span class="n"></span>${esc(l)}</div>`); }
    else rows.push(`<div class="c"><span class="n">${nl++}</span>${esc(l)}</div>`);
  }
  const post = d.B.slice(d.B.length - d.tail, d.B.length - d.tail + ctx);
  for (const l of post) rows.push(`<div class="c"><span class="n">${nl++}</span>${esc(l)}</div>`);
  if (d.tail > ctx) rows.push('<div class="gap">⋯</div>');
  return { html: rows.join(""), add, del };
}
const badges = (add, del) => `<span class="badges">${add ? `<b class="add">+${add}</b>` : ""}${del ? `<b class="del">−${del}</b>` : ""}</span>`;

/* ---------- the chat ---------- */
let chatRendered = null, aiAbort = null, aiBusy = false, ctxSel = null;
const thread = $("thread");
function scrollChat(force) { const m = $("aiMain"); if (force || m.scrollHeight - m.scrollTop - m.clientHeight < 160) m.scrollTop = m.scrollHeight; }
$("aiBtn").onclick = async () => {
  await saveNow();
  // the selected code goes along as context
  ctxSel = null;
  const f = activeFile();
  if (f && !f.data && cm.somethingSelected()) {
    const a = cm.getCursor("from"), b = cm.getCursor("to");
    ctxSel = { file: f.name, from: a.line + 1, to: b.line + 1, text: cm.getSelection() };
  }
  paintCtx();
  openSheet("aiSheet");
  if (chatRendered !== P.id) renderChat();
  $("aiSub").textContent = P.name;
  setTimeout(() => scrollChat(true), 30);
};
function paintCtx() {
  $("ctxChip").hidden = !ctxSel;
  if (ctxSel) $("ctxTxt").textContent = `הקטע המסומן: ${ctxSel.file} שורות ${ctxSel.from}–${ctxSel.to}`;
}
$("ctxX").onclick = () => { ctxSel = null; paintCtx(); };
$("aiNew").onclick = async () => {
  if (aiBusy) return;
  if (P.chat.length && !(await confirmBox("להתחיל שיחה חדשה? השיחה הזאת תימחק (השינויים בקוד נשארים).", "שיחה חדשה"))) return;
  P.chat = []; await saveNow(); renderChat();
};
function renderChat() {
  chatRendered = P.id;
  thread.innerHTML = "";
  if (!P.chat.length) {
    const hasCode = P.files.some((f) => !f.data && (f.content || "").trim());
    thread.innerHTML = `<div class="empty"><span class="bigspark">${SPARK}</span><span class="brand">AIM</span><strong>במה לעזור בקוד?</strong><p>אני רואה את כל הקבצים של "${esc(P.name)}". אפשר לשאול כל שאלה, או לבקש שינוי — ואני אכתוב אותו.</p>
      <div class="chips">${(hasCode ? ["תסביר לי מה הקוד עושה", "תמצא באגים ותתקן", "תוסיף dark mode", "תעשה את העיצוב יפה יותר"] : ["תכתוב לי משחק פשוט", "תבנה לי דף נחיתה", "תכתוב תוכנית Python שמחשבת ממוצע"]).map((c) => `<button type="button">${esc(c)}</button>`).join("")}</div></div>`;
    thread.querySelectorAll(".chips button").forEach((b) => { b.onclick = () => { $("aiIn").value = b.textContent; sendAI(); }; });
    return;
  }
  for (const msg of P.chat) thread.appendChild(msgEl(msg));
}
function msgEl(msg) {
  const row = document.createElement("div");
  if (msg.role === "user") {
    row.className = "row me";
    row.innerHTML = `<div class="ububble" dir="auto">${esc(msg.content)}</div>`;
    if (msg.sel) row.insertAdjacentHTML("beforeend", `<div class="sys" style="align-self:start">עם הקטע המסומן מ-${esc(msg.sel)}</div>`);
    return row;
  }
  row.className = "row ai";
  paintAI(row, msg, true);
  return row;
}
/** Draws (or redraws) an AI answer: text, change cards, buttons. */
function paintAI(row, msg, final) {
  const segs = parseAnswer(msg.content || "", final);
  const edits = segs.filter((s) => s.type === "edit");
  let html = '<div class="reply">';
  let plan = null;
  if (edits.length && final && msg.state !== "applied" && msg.state !== "undone") plan = planEdits(edits);
  let ei = 0, cards = [];
  const flush = () => { if (cards.length) { html += `<div class="edits">${cards.join("")}</div>`; cards = []; } };
  for (const s of segs) {
    if (s.type === "text") { flush(); html += md(s.s); }
    else if (s.type === "writing") { flush(); html += `<div class="writing"><span class="tspark">${SPARK}</span><span class="shimmer">כותב שינוי</span><span class="ef">${esc(s.file || "")}</span></div>`; }
    else {
      const i = ei++;
      let state = "", body = "", add = 0, del = 0, name = s.file || P.active;
      if (msg.state === "applied" || msg.state === "undone") {
        const info = (msg.cards || [])[i] || {};
        name = info.name || name; add = info.add || 0; del = info.del || 0;
        state = msg.state === "undone" ? '<span class="estate">בוטל</span>' : info.ok === false ? '<span class="estate bad">לא הוחל</span>' : '<span class="estate ok">✓ הוחל</span>';
        body = info.diff || "";
      } else if (plan) {
        const r = plan.results[i]; name = r.name;
        if (r.ok) { const d = diffHtml(r.before ?? "", r.after); add = d.add; del = d.del; body = d.html; state = r.created ? '<span class="estate">קובץ חדש</span>' : `<span class="estate">שורה ${r.line}</span>`; }
        else { state = `<span class="estate bad">${esc(r.why)}</span>`; body = `<div class="d">${esc(s.search).split("\n").join('</div><div class="d">')}</div>`; }
      }
      cards.push(`<details class="ecard"><summary><span class="chev">›</span><span class="ef">${esc(name)}</span>${badges(add, del)}${state}</summary><div class="diff">${body}</div></details>`);
    }
  }
  flush();
  html += "</div>";
  if (msg.err) html += `<div class="err">${esc(msg.err)}</div>`;
  if (final && edits.length) {
    if (!msg.state || msg.state === "pending") {
      const okN = plan ? plan.results.filter((r) => r.ok).length : 0, badN = plan ? plan.results.length - okN : 0;
      html += `<div class="ebtns">${okN ? `<button class="main" data-a="apply">החל ${okN === 1 ? "את השינוי" : `את ${okN} השינויים`}</button>` : ""}${badN ? `<button data-a="fix">בקש מה-AI לתקן ${badN === 1 ? "את מה שלא נמצא" : `את ${badN} שלא נמצאו`}</button>` : ""}</div>`;
    } else if (msg.state === "applied") html += `<div class="ebtns"><button data-a="run">▶ הרצה</button><button data-a="undo">ביטול השינויים</button></div>`;
    else if (msg.state === "undone") html += `<div class="ebtns"><button data-a="redo">החל שוב</button></div>`;
  }
  if (final) html += `<div class="afoot"><button class="act" data-a="copy" aria-label="העתקה">${ICON_COPY}</button>${msg.by ? `<span dir="ltr">${esc(msg.by)}</span>` : ""}${msg.cut ? "<span>· התשובה נקטעה</span>" : ""}</div>`;
  row.innerHTML = html;
  row.querySelectorAll("[data-a]").forEach((b) => { b.onclick = () => aiAction(b.dataset.a, msg, row, b); });
}
async function aiAction(a, msg, row, btn) {
  if (a === "copy") { await copyText(msg.content || ""); btn.classList.add("done"); btn.innerHTML = ICON_CHECK; setTimeout(() => { btn.classList.remove("done"); btn.innerHTML = ICON_COPY; }, 1500); return; }
  if (a === "run") { closeSheet("aiSheet"); setTimeout(runProject, 60); return; }
  if (a === "apply" || a === "redo") { applyEdits(msg, row); return; }
  if (a === "undo") { undoEdits(msg, row); return; }
  if (a === "fix") {
    const edits = parseAnswer(msg.content, true).filter((s) => s.type === "edit");
    const plan = planEdits(edits);
    const bad = plan.results.filter((r) => !r.ok).map((r) => `- ${r.name}: ${r.why}`).join("\n");
    $("aiIn").value = `חלק מהשינויים לא נמצאו בקוד:\n${bad}\nתשלח אותם שוב לפי הקוד הנוכחי, עם קטע SEARCH שמועתק בדיוק מהקובץ.`;
    sendAI();
  }
}
async function applyEdits(msg, row) {
  const edits = parseAnswer(msg.content, true).filter((s) => s.type === "edit");
  const plan = planEdits(edits);
  const undo = {}; const cards = [];
  await saveNow();
  for (const r of plan.results) {
    if (r.ok) {
      if (!(r.name in undo)) undo[r.name] = fileOf(r.name) ? (docs.get(r.name) ? docs.get(r.name).getValue() : fileOf(r.name).content || "") : null;
    }
  }
  // write the final text of every touched file
  const touched = Object.keys(undo);
  for (const name of touched) {
    const text = plan.texts.get(name);
    if (!fileOf(name)) P.files.push({ name, content: text });
    else setFileText(name, text);
  }
  for (const r of plan.results) {
    if (!r.ok) { cards.push({ name: r.name, ok: false, diff: `<div class="d">${esc(r.search)}</div>` }); continue; }
    const d = diffHtml(r.before ?? "", r.after); cards.push({ name: r.name, ok: true, add: d.add, del: d.del, diff: d.html });
  }
  msg.state = "applied"; msg.undo = undo; msg.after = Object.fromEntries(touched.map((n) => [n, plan.texts.get(n)])); msg.cards = cards;
  await saveNow();
  paintAI(row, msg, true);
  // show the first change in the editor
  const first = plan.results.find((r) => r.ok);
  if (first) {
    if (first.name !== P.active) showFile(first.name); else renderTabs();
    const l = Math.max(0, first.line - 1); revealLine(l);
    const n = (first.replace || "").split("\n").length; flashLines(first.name, l, l + n - 1);
  }
  toast(touched.length ? `השינויים הוחלו ב-${touched.join(", ")}` : "לא היה מה להחיל");
}
async function undoEdits(msg, row) {
  const changed = Object.keys(msg.undo || {}).filter((n) => { const f = fileOf(n); const now = f ? (docs.get(n) ? docs.get(n).getValue() : f.content || "") : null; return now !== (msg.after || {})[n]; });
  if (changed.length && !(await confirmBox(`שינית את ${changed.join(", ")} אחרי השינוי של ה-AI. הביטול יחזיר את הקובץ למצב שלפני ה-AI ויבטל גם את השינויים שלך. להמשיך?`, "ביטול בכל זאת", true))) return;
  for (const [name, old] of Object.entries(msg.undo || {})) {
    if (old === null) { P.files = P.files.filter((f) => f.name !== name); docs.delete(name); }
    else setFileText(name, old);
  }
  msg.state = "undone";
  await saveNow();
  showFile(fileOf(P.active) ? P.active : (P.files[0] ? P.files[0].name : ""));
  paintAI(row, msg, true);
  toast("השינויים בוטלו");
}
function autoGrow(ta) { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, innerHeight * 0.34) + "px"; }
$("aiIn").addEventListener("input", () => { autoGrow($("aiIn")); if (!aiBusy) $("aiSend").disabled = !$("aiIn").value.trim(); });
$("aiIn").addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); sendAI(); } });
$("aiSend").onclick = () => { if (aiBusy) { if (aiAbort) aiAbort.abort(); } else sendAI(); };
function setBusy(b) {
  aiBusy = b;
  const s = $("aiSend");
  s.classList.toggle("stop", b);
  s.innerHTML = b ? '<svg viewBox="0 0 24 24"><rect x="7" y="7" width="10" height="10" rx="2"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6"/></svg>';
  s.setAttribute("aria-label", b ? "עצירה" : "שליחה");
  s.disabled = !b && !$("aiIn").value.trim();
}
function projectForAI() {
  return P.files.filter((f) => !f.data).map((f) => ({ name: f.name, content: docs.get(f.name) ? docs.get(f.name).getValue() : f.content || "" }));
}
async function sendAI() {
  const text = $("aiIn").value.trim();
  if (!text || aiBusy) return;
  if (!Auth.read()) { needSignIn(); return; }
  await saveNow();
  if (!P.chat.length) thread.innerHTML = "";
  const um = { role: "user", content: text, ts: Date.now(), ...(ctxSel ? { sel: `${ctxSel.file} ${ctxSel.from}–${ctxSel.to}` } : {}) };
  P.chat.push(um); thread.appendChild(msgEl(um));
  $("aiIn").value = ""; autoGrow($("aiIn"));
  const am = { role: "assistant", content: "", ts: Date.now() };
  const row = document.createElement("div"); row.className = "row ai";
  const t0 = Date.now();
  row.innerHTML = `<div class="thinking"><span class="tspark">${SPARK}</span><span class="shimmer">חושב…</span><span class="st-time">0s</span></div>`;
  thread.appendChild(row); scrollChat(true);
  const tick = setInterval(() => { const el = row.querySelector(".st-time"); if (el) el.textContent = Math.round((Date.now() - t0) / 1000) + "s"; }, 1000);
  setBusy(true); aiAbort = new AbortController();
  const sel = ctxSel; ctxSel = null; paintCtx();
  let lastPaint = 0;
  try {
    const history = P.chat.slice(-20).map((m) => ({ role: m.role, content: m.role === "assistant" && m.state === "applied" ? m.content + "\n\n(The owner applied these changes.)" : m.role === "assistant" && m.state === "undone" ? m.content + "\n\n(The owner undid these changes.)" : m.content })).filter((m) => m.content);
    const end = await apiStream({ op: "run-chat", msgs: history, files: projectForAI(), active: P.active, selection: sel ? sel.text : "" }, (piece) => {
      am.content += piece;
      const now = performance.now();
      if (now - lastPaint > 90) { lastPaint = now; paintAI(row, am, false); scrollChat(); }
    }, aiAbort.signal);
    am.by = end.by || ""; if (end.cut) am.cut = true;
  } catch (e) {
    am.err = aiErrText(e);
    if (e && e.code === 401) setTimeout(needSignIn, 300);
  }
  clearInterval(tick);
  if (!am.content && !am.err) am.err = aiErrText(null);
  P.chat.push(am);
  paintAI(row, am, true);
  setBusy(false); aiAbort = null;
  await saveNow();
  scrollChat();
}
function needSignIn() { $("signErr").hidden = true; $("signEmail").value = Auth.email() || $("signEmail").value; openSheet("signSheet"); }

/* ---------- sign in ---------- */
$("signForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const b = $("signGo"); b.disabled = true; $("signErr").hidden = true;
  try {
    await Auth.grant("password", { email: $("signEmail").value.trim(), password: $("signPass").value });
    $("signPass").value = "";
    closeSheet("signSheet"); paintSettings(); toast("נכנסת לחשבון");
  } catch (err) {
    $("signErr").textContent = err.message === "bad-login" ? "האימייל או הסיסמה לא נכונים." : "אין חיבור לשרת. נסה שוב.";
    $("signErr").hidden = false;
  }
  b.disabled = false;
});

/* ======================================================================================================
   ADD CODE: paste a snippet, the AI finds where it belongs, shows it, and puts it there
   ====================================================================================================== */
let addState = null;
$("addBtn").onclick = async () => {
  const f = activeFile();
  if (!f || f.data) { toast("פתח קודם קובץ קוד"); return; }
  await saveNow();
  $("addFile").textContent = f.name;
  if (!addState || addState.file !== f.name || addState.done) resetAdd();
  openSheet("addSheet");
  if (!$("addCode").value) setTimeout(() => $("addCode").focus(), 80);
};
function resetAdd() {
  addState = null;
  $("addForm").hidden = false; $("addFlow").innerHTML = "";
  $("addCode").value = ""; $("addNote").value = "";
}
$("addCode").addEventListener("keydown", (e) => {
  if (e.key === "Tab") { e.preventDefault(); const ta = e.target, s = ta.selectionStart; ta.setRangeText("  ", s, ta.selectionEnd, "end"); }
});
$("addGo").onclick = () => {
  const snippet = $("addCode").value.replace(/\r\n?/g, "\n").replace(/^\n+|\s+$/g, "");
  if (!snippet.trim()) { toast("הדבק קודם את הקוד"); return; }
  if (!Auth.read()) { needSignIn(); return; }
  const f = activeFile();
  addState = { file: f.name, snapshot: docs.get(f.name) ? docs.get(f.name).getValue() : f.content || "", snippet, note: $("addNote").value.trim(), qa: [], result: null, done: false };
  $("addForm").hidden = true;
  const flow = $("addFlow"); flow.innerHTML = "";
  const lines = snippet.split("\n").length;
  flow.insertAdjacentHTML("beforeend", `<div class="row me"><div class="ububble">להוסיף ${lines === 1 ? "שורת קוד אחת" : lines + " שורות קוד"} ל-<bdi dir="ltr">${esc(f.name)}</bdi>${addState.note ? "<br>" + esc(addState.note) : ""}</div></div>`);
  placeAsk();
};
async function placeAsk() {
  const flow = $("addFlow");
  const row = document.createElement("div"); row.className = "row ai";
  const t0 = Date.now();
  row.innerHTML = `<div class="thinking"><span class="tspark">${SPARK}</span><span class="shimmer">מחפש את המקום הנכון בקוד…</span><span class="st-time">0s</span></div>`;
  flow.appendChild(row); row.scrollIntoView({ block: "end" });
  const tick = setInterval(() => { const el = row.querySelector(".st-time"); if (el) el.textContent = Math.round((Date.now() - t0) / 1000) + "s"; }, 1000);
  let r;
  try {
    r = await apiJson({ op: "run-place", file: { name: addState.file, content: addState.snapshot }, snippet: addState.snippet, note: addState.note, qa: addState.qa });
  } catch (e) {
    clearInterval(tick);
    row.innerHTML = `<div class="err">${esc(aiErrText(e))}</div><div class="ebtns"><button class="main" data-a="again">נסה שוב</button><button data-a="edit">חזרה לקוד</button></div>`;
    row.querySelector('[data-a="again"]').onclick = () => { row.remove(); placeAsk(); };
    row.querySelector('[data-a="edit"]').onclick = () => { $("addForm").hidden = false; flow.innerHTML = ""; };
    if (e && e.code === 401) setTimeout(needSignIn, 300);
    return;
  }
  clearInterval(tick);
  addState.result = r;
  if (!r.sure && r.question) { placeQuestion(row, r); return; }
  placeShow(row, r);
}
function placeQuestion(row, r) {
  row.innerHTML = `<div class="reply">${md(r.question)}</div>
    <div class="answer"><textarea placeholder="התשובה שלך…" dir="auto"></textarea>
    <div class="ebtns"><button class="main" data-a="send">שליחה</button><button data-a="guess">תחליט אתה</button></div></div>`;
  const ta = row.querySelector("textarea");
  const go = (answer) => {
    addState.qa.push({ q: r.question, a: answer });
    row.querySelector(".answer").remove();
    $("addFlow").insertAdjacentHTML("beforeend", `<div class="row me"><div class="ububble" dir="auto">${esc(answer)}</div></div>`);
    placeAsk();
  };
  row.querySelector('[data-a="send"]').onclick = () => { const a = ta.value.trim(); if (a) go(a); else ta.focus(); };
  row.querySelector('[data-a="guess"]').onclick = () => go("תחליט אתה לפי מה שהכי הגיוני, ותסביר למה.");
  setTimeout(() => ta.focus(), 50);
}
function placedText(r) {
  const lines = addState.snapshot.split("\n");
  const code = r.code.replace(/\s+$/, "").split("\n");
  if (r.mode === "replace") return { text: [...lines.slice(0, r.from - 1), ...code, ...lines.slice(r.to)].join("\n"), line: r.from - 1, count: code.length };
  return { text: [...lines.slice(0, r.after), ...code, ...lines.slice(r.after)].join("\n"), line: r.after, count: code.length };
}
function placeShow(row, r) {
  const res = placedText(r);
  const d = diffHtml(addState.snapshot, res.text, 4);
  const where = r.mode === "replace" ? `מחליף את שורות ${r.from}–${r.to}` : r.after === 0 ? "בתחילת הקובץ" : `אחרי שורה ${r.after}`;
  row.innerHTML = `<div class="reply">${md(r.why || "מצאתי מקום.")}</div>
    <div class="placecard"><div class="ph"><span class="ef">${esc(addState.file)}</span>${badges(d.add, d.del)}<span class="estate">${esc(where)}</span></div><div class="diff">${d.html}</div></div>
    <div class="ebtns"><button class="main" data-a="put">הכנס כאן</button><button data-a="no">זה לא המקום</button><button data-a="cancel">ביטול</button></div>`;
  row.querySelector('[data-a="put"]').onclick = () => placeApply(r);
  row.querySelector('[data-a="no"]').onclick = async () => {
    const hint = await ask("איפה זה צריך להיכנס? (אפשר להשאיר ריק ולתת ל-AI לחשוב שוב)", "", "חפש שוב");
    if (hint === null) return;
    const said = hint ? "Not there. " + hint : "That is not the right place. Think again and choose a better place.";
    addState.qa.push({ q: `You suggested: ${where} (${r.why})`, a: said });
    row.querySelector(".ebtns").remove();
    $("addFlow").insertAdjacentHTML("beforeend", `<div class="row me"><div class="ububble" dir="auto">${esc(hint || "זה לא המקום")}</div></div>`);
    placeAsk();
  };
  row.querySelector('[data-a="cancel"]').onclick = () => { closeSheet("addSheet"); };
  row.scrollIntoView({ block: "end" });
}
async function placeApply(r) {
  const f = fileOf(addState.file);
  if (!f) { toast("הקובץ כבר לא קיים"); return; }
  const now = docs.get(f.name) ? docs.get(f.name).getValue() : f.content || "";
  if (now !== addState.snapshot) {
    if (await confirmBox("הקוד בקובץ השתנה מאז החיפוש. לחפש מחדש את המקום?", "חפש מחדש")) { addState.snapshot = now; placeAsk(); }
    return;
  }
  const res = placedText(r);
  if (f.name !== P.active) showFile(f.name);
  setFileText(f.name, res.text.endsWith("\n") || !now.endsWith("\n") ? res.text : res.text + "\n");
  await saveNow();
  addState.done = true;
  closeSheet("addSheet");
  setTimeout(() => { revealLine(res.line); flashLines(f.name, res.line, res.line + res.count - 1); }, 80);
  toast(`הקוד נכנס בשורה ${res.line + 1} (אפשר לבטל עם ↶)`);
  resetAdd();
}

/* ---------- settings ---------- */
function paintSettings() {
  const t = document.documentElement.dataset.theme || "";
  document.querySelectorAll("#themeSeg button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === t)));
  const em = Auth.email();
  $("acctTxt").innerHTML = em ? `מחובר: <bdi dir="ltr">${esc(em)}</bdi>` : "לא מחובר";
  $("acctBtn").textContent = em ? "יציאה" : "כניסה";
  $("verTxt").textContent = "AIM Run " + VERSION;
}
document.querySelectorAll("#themeSeg button").forEach((b) => {
  b.onclick = () => {
    const v = b.dataset.v;
    if (v) document.documentElement.dataset.theme = v; else delete document.documentElement.dataset.theme;
    try { if (v) localStorage.setItem("aim-theme", v); else localStorage.removeItem("aim-theme"); } catch (e) {}
    paintTheme(); paintSettings();
  };
});
function paintTheme() {
  const dark = document.documentElement.dataset.theme ? document.documentElement.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  document.querySelector('meta[name="theme-color"]').content = dark ? "#151515" : "#faf9f5";
}
matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", paintTheme);
paintTheme();
$("fontMinus").onclick = () => { LS.set("font", Math.max(10, LS.get("font", 14) - 1)); applyFont(); };
$("fontPlus").onclick = () => { LS.set("font", Math.min(24, LS.get("font", 14) + 1)); applyFont(); };
$("acctBtn").onclick = async () => {
  if (Auth.email()) {
    if (!(await confirmBox("לצאת מהחשבון? זה מוציא גם מאפליקציית AIM בטלפון הזה.", "יציאה", true))) return;
    Auth.write(null); paintSettings();
  } else needSignIn();
};

/* ---------- start ---------- */
(async function start() {
  let list = [];
  try { list = await DB.all(); } catch (e) { toast("אין גישה לאחסון בטלפון — הפרויקטים לא יישמרו"); }
  let p = list.find((x) => x.id === LS.get("last", "")) || list.sort((a, b) => b.updated - a.updated)[0];
  if (!p) { p = newProjectObj(await sampleProject()); try { await DB.put(p); } catch (e) {} }
  await openProject(p);
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    const had = !!navigator.serviceWorker.controller;
    // a new version took over: save and reload once, so the fix shows at once
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (had && !aiBusy) saveNow().then(() => location.reload()); });
    navigator.serviceWorker.register("sw.js").then((r) => r.update()).catch(() => {});
  }
})();
