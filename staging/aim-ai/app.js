/* AIM AI — the chat app for our own model (a fine-tune of Qwen3.5-9B, served by llama-server on the Mac home server).
   Vanilla PWA, no build. Backend: the `aimai` edge function on the Mac's Supabase (owner only; streams from the model;
   stores the chats). Chats are also kept on the device (IndexedDB) so the app opens and reads offline. */
"use strict";

const VERSION = "0.1.0 · 2026-12-17";
const SUPABASE_URL = "https://aim-server.tailb5f2e1.ts.net";
const SUPABASE_KEY = "sb_publishable_Zi-hSqkXHAIOI_-asYt4Z2_Dwuru82h";   // public by design (the server checks the owner)
const SESSION_KEY = "sb-aim-server-auth-token";                          // the same sign-in as the AIM app
const FN = "aimai";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
const nowIso = () => new Date().toISOString();
const narrow = matchMedia("(max-width: 899px)");
const app = document.getElementById("app");
const coarse = matchMedia("(pointer: coarse)");

const IC = {
  copy: '<svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-7A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  redo: '<svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2.34 5.66"/><path d="M20 5v6h-6"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
  chev: '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
  more: '<svg viewBox="0 0 24 24"><circle cx="5.5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18.5" cy="12" r="1.6"/></svg>',
  pin: '<svg viewBox="0 0 24 24"><path d="M9 4h6l-1 6 4 3v2H6v-2l4-3zM12 15v6"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/></svg>',
  pen: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
  send: '<svg viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
  stop: '<svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2.5"/></svg>',
};

/* ---------- the visible area (keyboard open = smaller), like the AIM app ---------- */
(function fitViewport() {
  const vv = window.visualViewport;
  const set = () => {
    const h = vv ? vv.height : innerHeight, top = vv ? vv.offsetTop : 0;
    document.documentElement.style.setProperty("--app-h", h + "px");
    document.body.style.top = top + "px";
  };
  if (vv) { vv.addEventListener("resize", set); vv.addEventListener("scroll", set); }
  addEventListener("resize", set);
  addEventListener("orientationchange", () => [60, 250, 600].forEach((ms) => setTimeout(() => { scrollTo(0, 0); set(); }, ms)));
  set();
})();
/* the chat runs under the glass bar and composer: their heights → --hdr-h / --ftr-h */
(function glassHeights() {
  const set = () => {
    document.documentElement.style.setProperty("--hdr-h", $("top").offsetHeight + "px");
    document.documentElement.style.setProperty("--ftr-h", $("composer").offsetHeight + "px");
  };
  if (window.ResizeObserver) { const ro = new ResizeObserver(set); ro.observe($("top")); ro.observe($("composer")); }
  set();
})();

/* ---------- settings (on this device) ---------- */
const S = (() => {
  const def = { font: 16, thinkOpen: false, enterSend: true, persona: "", temp: 0.6, sideHidden: false };
  let v = def;
  try { v = { ...def, ...JSON.parse(localStorage.getItem("aimai-settings") || "{}") }; } catch (e) {}
  return new Proxy(v, { set(o, k, val) { o[k] = val; try { localStorage.setItem("aimai-settings", JSON.stringify(o)); } catch (e) {} return true; } });
})();
function applyFont() { document.documentElement.style.setProperty("--fs", S.font + "px"); $("fontVal").textContent = S.font; }
applyFont();

/* ---------- small UI helpers ---------- */
let toastT;
function toast(msg, ms = 2600) { const t = $("toast"); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, ms); }
let dlgClose = null;
function dialog(msg, buttons, input) {
  return new Promise((res) => {
    const d = $("dlg"), inp = $("dlgIn");
    $("dlgMsg").textContent = msg;
    inp.hidden = input === undefined; inp.value = input ?? "";
    const done = (value) => { d.hidden = true; dlgClose = null; document.removeEventListener("keydown", onKey, true); res({ value, text: inp.value }); };
    const onKey = (e) => { if (e.key === "Escape") { e.stopPropagation(); done(null); } else if (e.key === "Enter" && !inp.hidden && document.activeElement === inp) { e.preventDefault(); done(true); } };
    document.addEventListener("keydown", onKey, true);
    $("dlgBtns").innerHTML = "";
    for (const b of buttons) {
      const el = document.createElement("button"); el.textContent = b.label; if (b.cls) el.className = b.cls;
      el.onclick = () => done(b.value); $("dlgBtns").appendChild(el);
    }
    dlgClose = () => done(null);
    d.onclick = (e) => { if (e.target === d) done(null); };
    d.hidden = false;
    setTimeout(() => (input !== undefined ? inp : $("dlgBtns").lastElementChild)?.focus(), 30);
    if (input !== undefined) setTimeout(() => inp.select(), 40);
  });
}
const askText = async (msg, value, ok = "שמירה") => { const r = await dialog(msg, [{ label: "ביטול", value: false, cls: "cancel" }, { label: ok, value: true, cls: "main" }], value); return r.value ? r.text.trim() : null; };
const confirmBox = async (msg, ok = "אישור", warn = false) => (await dialog(msg, [{ label: "ביטול", value: false, cls: "cancel" }, { label: ok, value: true, cls: warn ? "warn" : "main" }])).value === true;
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch (e) {
    const ta = document.createElement("textarea"); ta.value = t; ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); } catch (e2) {} ta.remove(); return true;
  }
}
function flashDone(btn, label) {
  const old = btn.innerHTML; btn.classList.add("done"); btn.innerHTML = IC.check + (label ? `<span>${label}</span>` : "");
  setTimeout(() => { btn.classList.remove("done"); btn.innerHTML = old; }, 1500);
}

/* ---------- layers (drawer, modals, menus) close with Esc and with the phone's back button ---------- */
const layers = [];
let ignorePop = false;
function pushLayer(name, close) { layers.push({ name, close }); try { history.pushState({ layer: name }, ""); } catch (e) {} }
function dropLayer(name, fromHistory) {
  const i = layers.map((l) => l.name).lastIndexOf(name); if (i < 0) return;
  layers.splice(i, 1);
  if (!fromHistory) { try { if (history.state && history.state.layer === name) { ignorePop = true; history.back(); } } catch (e) {} }
}
addEventListener("popstate", () => {
  if (ignorePop) { ignorePop = false; return; }
  if (dlgClose) { dlgClose(); return; }
  const top = layers[layers.length - 1];
  if (top) { layers.pop(); top.close(true); }
});
function openModal(id) {
  const m = $(id); if (!m.hidden) return;
  m.hidden = false; closeMenus();
  pushLayer(id, () => { m.hidden = true; });
  m.onclick = (e) => { if (e.target === m) closeModal(id); };
  setTimeout(() => m.querySelector("input:not([type=checkbox]):not([type=range]), textarea, button")?.focus({ preventScroll: true }), 60);
}
function closeModal(id) { const m = $(id); if (m.hidden) return; m.hidden = true; dropLayer(id); }
document.querySelectorAll("[data-close]").forEach((b) => { b.onclick = () => closeModal(b.closest(".modal").id); });

/* ======================================================================================================
   sign-in (the AIM account) and calls to the `aimai` function on the Mac server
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
  email() { const s = this.read(); return (s && s.user && s.user.email) || ""; },
};
class AiError extends Error { constructor(code, msg) { super(msg || String(code)); this.code = code; } }
async function api(body, signal, needAuth = true) {
  const t = await Auth.token();
  if (!t && needAuth) throw new AiError(401);
  let r;
  try {
    r = await fetch(`${SUPABASE_URL}/functions/v1/${FN}`, { method: "POST", signal, headers: { Authorization: `Bearer ${t || SUPABASE_KEY}`, apikey: SUPABASE_KEY, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  } catch (e) { if (e.name === "AbortError") throw e; throw new AiError(0, "network"); }
  return r;
}
async function apiJson(body, signal, needAuth = true) {
  const r = await api(body, signal, needAuth);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new AiError(r.status, j.error);
  return j;
}
/** Streams the answer: onPiece gets {r} (thinking) / {t} (answer) pieces. Returns the final {done, by, ms, tokens}. */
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
      if (o.r || o.t) onPiece(o);
      if (o.done) end = o;
      if (o.error) throw new AiError(503, o.error);
    }
  }
  if (!end) throw new AiError(502, "cut");
  return end;
}

/* ======================================================================================================
   storage: chats on the device (IndexedDB), the server keeps the real copy
   ====================================================================================================== */
const Store = {
  db: null,
  open() {
    if (this.db) return Promise.resolve(this.db);
    return new Promise((res, rej) => {
      const r = indexedDB.open("aimai", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("chats", { keyPath: "id" });
      r.onsuccess = () => { this.db = r.result; res(this.db); };
      r.onerror = () => rej(r.error);
    });
  },
  async tx(mode, fn) { const db = await this.open(); return new Promise((res, rej) => { const t = db.transaction("chats", mode); const st = t.objectStore("chats"); const out = fn(st); t.oncomplete = () => res(out && out.result); t.onerror = () => rej(t.error); }); },
  all() { return this.tx("readonly", (s) => s.getAll()); },
  put(c) { const { stale, ...row } = c; return this.tx("readwrite", (s) => s.put(JSON.parse(JSON.stringify(row)))).catch(() => {}); },
  del(id) { return this.tx("readwrite", (s) => s.delete(id)).catch(() => {}); },
};

const chats = new Map();       // id → {id, title, pinned, created_at, updated_at, messages | null, dirty, synced}
let cur = null;                // the open chat (null = a new, empty one)
let busy = null;               // {chat, msg, abort}
let lastStatus = { state: "checking" }, lastSpeed = null;
const openThink = new Map();   // message id → the owner opened/closed its thinking

/* ======================================================================================================
   markdown + code + math
   ====================================================================================================== */
const hlCache = new Map(), mathCache = new Map();
function highlight(text, lang) {
  const key = lang + "\u0000" + text;
  if (hlCache.has(key)) return hlCache.get(key);
  let html;
  try {
    const l = (lang || "").toLowerCase();
    if (l && hljs.getLanguage(l)) html = hljs.highlight(text, { language: l, ignoreIllegals: true }).value;
    else if (text.length < 4000 && !["text", "txt", "plain", "plaintext", "output"].includes(l)) html = hljs.highlightAuto(text).value;
    else html = esc(text);
  } catch (e) { html = esc(text); }
  if (hlCache.size > 400) hlCache.clear();
  hlCache.set(key, html);
  return html;
}
function renderMath(tex, display) {
  const key = (display ? "D" : "I") + tex;
  if (mathCache.has(key)) return mathCache.get(key);
  let html;
  try { html = katex.renderToString(tex, { displayMode: display, throwOnError: false, strict: "ignore", output: "htmlAndMathml", trust: false }); }
  catch (e) { html = `<code class="math-err">${esc(tex)}</code>`; }
  if (mathCache.size > 600) mathCache.clear();
  mathCache.set(key, html);
  return html;
}
const LANG_LABEL = { js: "javascript", ts: "typescript", py: "python", sh: "bash", shell: "bash", cpp: "c++", cs: "c#", md: "markdown", yml: "yaml", html: "html", "": "" };
marked.use({
  gfm: true, breaks: true,
  extensions: [
    {
      name: "mathBlock", level: "block",
      start(src) { const i = src.search(/\$\$|\\\[/); return i < 0 ? undefined : i; },
      tokenizer(src) {
        const m = /^\$\$([\s\S]+?)\$\$[^\S\n]*(?:\n|$)/.exec(src) || /^\\\[([\s\S]+?)\\\][^\S\n]*(?:\n|$)/.exec(src);
        if (m) return { type: "mathBlock", raw: m[0], text: m[1].trim() };
      },
      renderer(t) { return `<div class="mathblk"><span class="mathph" data-d="1" data-tex="${esc(t.text)}"></span></div>`; },
    },
    {
      name: "mathInline", level: "inline",
      start(src) { const i = src.search(/\$|\\\(/); return i < 0 ? undefined : i; },
      tokenizer(src) {
        let m = /^\$\$([^$]+?)\$\$/.exec(src);
        if (m) return { type: "mathInline", raw: m[0], text: m[1].trim(), display: true };
        m = /^\\\(([\s\S]+?)\\\)/.exec(src);
        if (m) return { type: "mathInline", raw: m[0], text: m[1].trim(), display: false };
        m = /^\$(?=[^\s$])((?:\\.|[^\\$\n])*?[^\s\\$])\$(?!\d)/.exec(src);
        if (m) return { type: "mathInline", raw: m[0], text: m[1], display: false };
      },
      renderer(t) { return `<span class="mathph" data-d="${t.display ? 1 : 0}" data-tex="${esc(t.text)}"></span>`; },
    },
  ],
  renderer: {
    code({ text, lang }) {
      const l = String(lang || "").trim().split(/\s+/)[0];
      const label = LANG_LABEL[l.toLowerCase()] ?? l.toLowerCase();
      return `<div class="code"><div class="code-h"><span class="lang">${esc(label || "code")}</span></div><pre><code class="hljs">${highlight(text, l)}</code></pre></div>`;
    },
    html({ text }) { return esc(text); },   // the model's raw HTML is shown as text, never run
  },
});
DOMPurify.addHook("afterSanitizeAttributes", (n) => { if (n.tagName === "A") { n.setAttribute("target", "_blank"); n.setAttribute("rel", "noopener noreferrer"); } });
const DIR_SEL = "p, ul, ol, h1, h2, h3, h4, h5, h6, blockquote, th, td";   // a list takes one direction (from its first words), so its bullets stay in one line
function mdInto(el, src, live) {
  let html;
  try { html = DOMPurify.sanitize(marked.parse(String(src || "")), { ADD_ATTR: ["target", "data-tex", "data-d"], FORBID_TAGS: ["style", "form", "input", "button", "iframe"], ALLOWED_URI_REGEXP: /^(?:https?|mailto):/i }); }
  catch (e) { html = `<p>${esc(src)}</p>`; }
  el.innerHTML = html;
  el.querySelectorAll(DIR_SEL).forEach((n) => n.setAttribute("dir", "auto"));
  // after sanitising: our own pieces (copy buttons; KaTeX's trusted output in place of the math placeholders)
  el.querySelectorAll(".mathph").forEach((n) => { n.outerHTML = renderMath(n.getAttribute("data-tex") || "", n.getAttribute("data-d") === "1"); });
  el.querySelectorAll(".code-h").forEach((h) => h.insertAdjacentHTML("beforeend", `<button class="copybtn" type="button">${IC.copy}<span>העתקה</span></button>`));
  el.querySelectorAll("table").forEach((t) => { if (!t.parentElement.classList.contains("tablewrap")) { const w = document.createElement("div"); w.className = "tablewrap"; t.replaceWith(w); w.appendChild(t); } });
  if (live) {
    let last = el.lastElementChild;
    while (last && /^(UL|OL|BLOCKQUOTE|LI)$/.test(last.tagName) && last.lastElementChild) last = last.lastElementChild;
    const cur = document.createElement("span"); cur.className = "cursor";
    if (last && /^(P|LI|H\d|TD)$/.test(last.tagName)) last.appendChild(cur); else el.appendChild(cur);
  }
}
document.addEventListener("click", (e) => {
  const b = e.target.closest(".copybtn"); if (!b) return;
  const code = b.closest(".code")?.querySelector("pre code"); if (!code) return;
  copyText(code.textContent).then(() => flashDone(b, "הועתק"));
});

/* ---------- thinking: <think>…</think> in the text, or the server's separate reasoning pieces ---------- */
function splitThink(m) {
  let think = m.think || "", ans = m.content || "", open = false;
  const o = ans.indexOf("<think>"), c = ans.indexOf("</think>");
  if (c >= 0 && (o < 0 || o < c)) { think += ans.slice(o >= 0 ? o + 7 : 0, c); ans = ans.slice(c + 8); }
  else if (o >= 0 && !ans.slice(0, o).trim()) { think += ans.slice(o + 7); ans = ""; open = true; }
  return { think: think.trim(), ans: ans.replace(/^\s+/, ""), open };
}


/* ======================================================================================================
   empty new chat: drifting copies of the mark (AIM's drifting-letters background, with our mark instead of letters)
   ====================================================================================================== */
const MARK_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="44 50 840 840"><g transform="translate(0,930) scale(0.1,-0.1)"><path d="M4630 8514 c-286 -651 -651 -1338 -868 -1634 -177 -241 -394 -462 -632 -646 -111 -86 -263 -184 -575 -371 -409 -245 -606 -366 -1240 -762 -232 -144 -431 -279 -528 -357 -101 -81 -246 -207 -246 -214 0 -3 46 -35 102 -72 56 -36 140 -94 187 -129 47 -34 128 -94 180 -133 141 -104 500 -374 620 -467 58 -45 146 -112 195 -149 50 -38 144 -111 210 -164 216 -172 306 -232 465 -311 210 -105 399 -145 776 -165 583 -31 784 -152 1028 -620 107 -206 219 -488 256 -650 7 -30 15 -50 17 -44 3 10 -43 201 -227 924 -65 255 -118 482 -185 790 -73 340 -183 559 -376 751 -185 184 -457 333 -738 403 -239 60 -418 73 -1156 81 -291 3 -531 7 -532 9 -2 2 160 6 359 9 611 11 982 40 1298 103 519 102 971 290 1635 677 497 289 614 367 745 497 101 99 169 198 216 313 56 138 68 210 68 407 0 156 -4 188 -28 295 -35 149 -81 275 -157 428 -77 153 -144 252 -465 682 -152 205 -263 391 -345 584 l-15 34 -44 -99z M6236 6030 c-228 -36 -397 -130 -596 -330 -226 -226 -453 -561 -792 -1170 -164 -293 -453 -858 -445 -867 2 -1 31 26 65 61 202 211 557 480 800 604 358 184 666 269 1098 302 207 16 663 40 739 39 64 -1 60 -2 -50 -14 -484 -51 -804 -176 -1165 -453 -100 -78 -448 -423 -576 -572 -385 -448 -556 -777 -641 -1225 -21 -114 -27 -780 -11 -1315 l13 -425 83 130 c186 291 838 1266 994 1485 211 299 344 470 474 614 213 234 392 365 1114 817 461 288 741 473 1112 739 l287 204 -224 165 c-243 181 -291 216 -745 549 -500 367 -560 410 -637 456 -82 49 -233 119 -313 146 -158 53 -443 82 -584 60z"/></g></svg>';
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const marks = (() => {
  const cv = $("marks"), cx = cv.getContext("2d");
  let on = false, raf = 0, last = 0, w = 0, h = 0, dpr = 1, cell = 34, sprite = null, t0 = performance.now();
  function size() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = cv.getBoundingClientRect(); w = Math.max(1, r.width); h = Math.max(1, r.height);
    cv.width = w * dpr; cv.height = h * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cell = w < 600 ? 30 : 36;
  }
  function recolor() {   // the mark drawn once into a small picture in the theme's colour; every frame only stamps it
    const ink = getComputedStyle(document.documentElement).getPropertyValue("--mark-ink").trim() || "#1b1b21";
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas"); c.width = c.height = 96;
      c.getContext("2d").drawImage(img, 0, 0, 96, 96); sprite = c;
      if (on) draw(performance.now());
    };
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(MARK_SVG.replace("<path ", `<path fill="${ink}" `));
  }
  const SEED = Math.random() * 1000;   // a new pattern on every visit
  function hash(i, j, k) { const n = Math.sin(i * 127.1 + j * 311.7 + k * 74.7 + SEED) * 43758.5453; return n - Math.floor(n); }
  function noise(x, y, z) {   // smooth 3D value noise (the same field as AIM's letters)
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), fx = x - i, fy = y - j, fz = z - k;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), ww = fz * fz * (3 - 2 * fz), L = (a, b, f) => a + (b - a) * f;
    return L(L(L(hash(i, j, k), hash(i + 1, j, k), u), L(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v),
             L(L(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), L(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v), ww) * 2 - 1;
  }
  function field(x, y, t) {
    const dx = noise(x * .04, y * .04, t * .07) * 6, dy = noise(x * .04 + 17, y * .04 + 31, t * .07) * 6;
    const px = x + dx + t * .9, py = y + dy + Math.sin(t * .13) * 6;
    return Math.max(-1, Math.min(1, (noise(px * .08, py * .08, t * .22) * .7 + noise(px * .19, py * .19, t * .35) * .3) * 1.3));
  }
  function draw(now) {
    if (!sprite) return;
    const t = (now - t0) / 1000 * .55;   // slower than the letters: the marks are bigger
    cx.clearRect(0, 0, w, h);
    const cols = Math.ceil(w / cell) + 1, rows = Math.ceil(h / cell) + 1;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const n = Math.sin(i * 127.1 + j * 311.7) * 43758.5453, g = n - Math.floor(n);   // fixed per-cell grain
      const v = Math.max(0, Math.min(1, field(i * .55, j * .55, t) * .95 + .5 + (g - .5) * .18));
      if (v < .3) continue;
      const s = cell * (.22 + .62 * (v - .3) / .7);
      const ox = (g - .5) * cell * .3, oy = (((g * 7.3) % 1) - .5) * cell * .3;
      cx.globalAlpha = .35 + .65 * v;
      cx.drawImage(sprite, i * cell + cell / 2 + ox - s / 2, j * cell + cell / 2 + oy - s / 2, s, s);
    }
    cx.globalAlpha = 1;
  }
  function loop(now) {
    if (!on) return;
    if (now - last > 33) { last = now; draw(now); }   // ~30 fps, like AIM
    raf = requestAnimationFrame(loop);
  }
  if (window.ResizeObserver) new ResizeObserver(() => { size(); if (on) draw(performance.now()); }).observe(cv);
  else addEventListener("resize", () => { size(); if (on) draw(performance.now()); });
  document.addEventListener("visibilitychange", () => { cancelAnimationFrame(raf); if (!document.hidden && on && !reduceMotion) raf = requestAnimationFrame(loop); });
  size(); recolor();
  return {
    recolor,
    set(v) {
      app.classList.toggle("is-empty", v);
      if (v === on) return; on = v; cancelAnimationFrame(raf);
      if (!on) return;
      size(); draw(performance.now());
      if (!reduceMotion) raf = requestAnimationFrame(loop);
    },
  };
})();

/* ======================================================================================================
   the thread
   ====================================================================================================== */
const thread = $("thread"), scroller = $("scroller");
const nearBottom = () => scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 140;
function toBottom(smooth) { scroller.scrollTo({ top: scroller.scrollHeight, behavior: smooth ? "smooth" : "auto" }); }
scroller.addEventListener("scroll", () => { $("toBottom").hidden = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 320; }, { passive: true });
$("toBottom").onclick = () => toBottom(true);

const SUGG = [
  { b: "פתור צעד אחר צעד", s: "את המשוואה x² − 5x + 6 = 0", p: "פתור צעד אחר צעד את המשוואה $x^2-5x+6=0$, ובדוק את הפתרונות." },
  { b: "כתוב לי קוד", s: "פונקציה ב-Python שבודקת מספר ראשוני", p: "כתוב פונקציה ב-Python שבודקת אם מספר הוא ראשוני, עם הסבר קצר ודוגמאות." },
  { b: "הסבר לי בפשטות", s: "איך מודל שפה לומד", p: "הסבר לי במילים פשוטות איך מודל שפה כמו AIM AI לומד מאימון." },
  { b: "עזרה בכתיבה", s: "הודעה מנומסת לביטול פגישה", p: "נסח לי הודעה קצרה ומנומסת לביטול פגישה מחר, בעברית." },
];
function heroHtml() {
  return `<div class="hero"><div class="glow"><span class="bspark"></span></div><h1>במה אפשר לעזור?</h1><p>AIM AI — המודל שלנו, רץ על השרת שלנו במק.</p>
    <div class="sugg">${SUGG.map((x, i) => `<button type="button" data-i="${i}"><b>${esc(x.b)}</b><span>${esc(x.s)}</span></button>`).join("")}</div></div>`;
}
thread.addEventListener("click", (e) => {
  const sb = e.target.closest(".sugg button");
  if (sb) { send(SUGG[+sb.dataset.i].p, []); }
});

function renderThread() {
  thread.innerHTML = "";
  if (!cur || !cur.messages || !cur.messages.length) {
    if (cur && cur.messages === null) thread.innerHTML = `<div class="loadmsg"><span class="bspark"></span><span class="shimmer">טוען את השיחה…</span></div>`;
    else thread.innerHTML = heroHtml();
  } else {
    cur.messages.forEach((m) => thread.appendChild(m.role === "user" ? userEl(m) : aiEl(m)));
    markLast();
  }
  marks.set(!cur || (Array.isArray(cur.messages) && !cur.messages.length));
  $("ctitle").textContent = cur && cur.title || "";
  document.title = cur && cur.title ? cur.title + " · AIM AI" : "AIM AI";
  paintSend();
}
function markLast() {
  thread.querySelectorAll(".msg.ai.last").forEach((n) => n.classList.remove("last"));
  const els = thread.querySelectorAll(".msg.ai"); if (els.length) els[els.length - 1].classList.add("last");
  // regenerate only on the last answer
  thread.querySelectorAll(".act[data-a=regen]").forEach((b) => { b.hidden = !b.closest(".msg").classList.contains("last") || !!busy; });
}
const extOf = (n) => (String(n).match(/\.([a-z0-9]+)$/i) || [, ""])[1].toLowerCase();
const fmtSize = (n) => n < 1024 ? n + " B" : n < 1048576 ? (n / 1024).toFixed(n < 10240 ? 1 : 0) + " KB" : (n / 1048576).toFixed(1) + " MB";
function fileChip(f, removable, i) {
  return `<span class="fchip${removable ? "" : " view"}" ${removable ? "" : `data-view="${i}"`}><span class="fic">${esc(extOf(f.name).slice(0, 4) || "txt")}</span><span class="fn"><b>${esc(f.name)}</b><small>${fmtSize(f.size || f.text.length)}</small></span>${removable ? `<button class="fx" type="button" data-rm="${i}" aria-label="הסרה">✕</button>` : ""}</span>`;
}
function userEl(m) {
  const el = document.createElement("div"); el.className = "msg me"; el.dataset.id = m.id;
  el.innerHTML = (m.files && m.files.length ? `<div class="ufiles">${m.files.map((f, i) => fileChip(f, false, i)).join("")}</div>` : "") +
    (m.content ? `<div class="ubub" dir="auto">${esc(m.content)}</div>` : "") +
    `<div class="uacts"><button class="act" data-a="ucopy" aria-label="העתקה" title="העתקה">${IC.copy}</button><button class="act" data-a="edit" aria-label="עריכה" title="עריכה">${IC.edit}</button></div>`;
  return el;
}
function aiEl(m) {
  const el = document.createElement("div"); el.className = "msg ai"; el.dataset.id = m.id;
  el.innerHTML = `<div class="ahead"><span class="bspark"></span><span class="who">AIM AI</span></div><div class="abody"></div><div class="afoot"></div>`;
  paintAI(el, m, busy && busy.msg === m);
  return el;
}
const secs = (ms) => Math.max(1, Math.round(ms / 1000));
function paintAI(el, m, live) {
  el.classList.toggle("live", !!live);
  const body = el.querySelector(".abody");
  const { think, ans, open } = splitThink(m);
  const thinkingNow = live && (open || (!!think && !ans));
  // keep what the owner already sees (open thinking, its scroll) while the answer streams
  let det = body.querySelector(":scope > details.think");
  if (think || thinkingNow) {
    if (!det) {
      det = document.createElement("details"); det.className = "think";
      det.innerHTML = `<summary></summary><div class="tbody"></div>`;
      det.open = openThink.has(m.id) ? openThink.get(m.id) : !!S.thinkOpen;
      det.addEventListener("toggle", () => openThink.set(m.id, det.open));
      body.prepend(det);
    }
    const sum = det.querySelector("summary");
    const label = thinkingNow ? `<span class="shimmer">חושב…</span><span class="t">${secs(Date.now() - m.ts)} שנ׳</span>` : `<span>${m.thinkMs ? (secs(m.thinkMs) === 1 ? "חשב שנייה אחת" : `חשב ${secs(m.thinkMs)} שניות`) : "המחשבות של המודל"}</span>`;
    if (sum.dataset.l !== label) { sum.innerHTML = label + IC.chev; sum.dataset.l = label; }
    const tb = det.querySelector(".tbody");
    const stick = tb.scrollHeight - tb.scrollTop - tb.clientHeight < 30;
    if (tb.textContent !== think) tb.textContent = think;
    if (thinkingNow && stick) tb.scrollTop = tb.scrollHeight;
  } else if (det) det.remove();

  let md = body.querySelector(":scope > .md");
  let wait = body.querySelector(":scope > .waiting");
  if (live && !ans && !think && !open) {
    if (!wait) { wait = document.createElement("div"); wait.className = "waiting"; body.appendChild(wait); }
    const s = secs(Date.now() - m.ts);
    wait.innerHTML = `<span class="shimmer">${s > 25 ? "המודל חושב… (המק עובד קשה)" : "חושב…"}</span><span class="t">${s} שנ׳</span>`;
  } else if (wait) wait.remove();
  if (ans) {
    if (!md) { md = document.createElement("div"); md.className = "md"; body.appendChild(md); }
    mdInto(md, ans, live);
  } else if (md) md.remove();

  let card = body.querySelector(":scope > .ecard"), note = body.querySelector(":scope > .note");
  if (card) card.remove(); if (note) note.remove();
  if (!live && m.err) body.insertAdjacentHTML("beforeend", errCard(m.err));
  else if (!live && (m.stopped || m.cut)) body.insertAdjacentHTML("beforeend", `<div class="note">${m.stopped ? "נעצר." : "התשובה נקטעה — הגיעה לאורך המרבי. אפשר לכתוב ״המשך״."}</div>`);

  const foot = el.querySelector(".afoot");
  if (live || (!ans && m.err)) { foot.innerHTML = ""; return; }
  const speed = m.tokens && m.ms ? (m.tokens / (m.ms / 1000)).toFixed(1) : "";
  const meta = [m.ms ? `${(m.ms / 1000).toFixed(1)} שנ׳` : "", speed ? `${speed} טוקנים/שנ׳` : ""].filter(Boolean).join(" · ");
  foot.innerHTML = `<button class="act" data-a="copy" aria-label="העתקת התשובה" title="העתקה">${IC.copy}</button>` +
    `<button class="act" data-a="regen" aria-label="תשובה חדשה" title="תשובה חדשה">${IC.redo}</button>` +
    (meta ? `<span class="meta" title="${esc(m.by || "")}">${meta}</span>` : "");
  foot.querySelector("[data-a=regen]").hidden = !el.classList.contains("last") || !!busy;
}
function errCard(code) {
  const t = {
    offline: ["המודל שלנו לא זמין כרגע", "השרת במק לא עונה, או שהמודל עוד לא עלה (הוא עדיין באימון). ננסה שוב כשהוא יחזור."],
    loading: ["המודל נטען עכשיו", "זה לוקח כמה רגעים אחרי שהשרת עולה. נסה שוב בעוד רגע."],
    network: ["אין חיבור לשרת של AIM", "בדוק את האינטרנט ונסה שוב."],
    signin: ["צריך להיכנס לחשבון AIM", "אותו אימייל וסיסמה של אפליקציית AIM."],
    owner: ["החשבון הזה לא של הבעלים", "AIM AI פתוח רק לבעלים של AIM."],
    empty: ["המודל לא כתב כלום", "נסה לשאול שוב, אולי בניסוח אחר."],
    other: ["המודל לא ענה הפעם", "נסה שוב בעוד רגע."],
  }[code] || ["המודל לא ענה הפעם", "נסה שוב בעוד רגע."];
  const soft = code === "offline" || code === "loading";
  return `<div class="ecard${soft ? " off" : ""}"><div><b>${t[0]}</b><br>${t[1]}</div><div class="ebtns">${code === "signin" ? `<button class="primary sm" data-a="signin">כניסה</button>` : `<button class="primary sm" data-a="retry">נסה שוב</button>`}</div></div>`;
}
function errCode(e) {
  if (!e) return "other";
  if (e.code === 401) return "signin";
  if (e.code === 403) return "owner";
  if (e.code === 0) return "network";
  if (e.message === "offline" || e.message === "loading" || e.message === "empty") return e.message;
  return "other";
}

/* message actions */
thread.addEventListener("click", async (e) => {
  const v = e.target.closest("[data-view]");
  if (v) { const m = msgOf(v); const f = m && m.files[+v.dataset.view]; if (f) viewFile(f); return; }
  const b = e.target.closest("[data-a]"); if (!b) return;
  const el = b.closest(".msg"); const m = msgOf(b);
  const a = b.dataset.a;
  if (a === "signin") { needSignIn(); return; }
  if (!m) return;
  if (a === "copy") { await copyText(splitThink(m).ans); flashDone(b); }
  else if (a === "ucopy") { await copyText(m.content); flashDone(b); }
  else if (a === "regen" || a === "retry") regenerate(m);
  else if (a === "edit") startEdit(el, m);
});
const msgOf = (node) => { const el = node.closest(".msg"); return el && cur && cur.messages ? cur.messages.find((x) => x.id === el.dataset.id) : null; };
function viewFile(f) {
  const d = document.createElement("div");
  dialog(f.name, [{ label: "סגירה", value: true, cls: "main" }]);
  const box = $("dlgMsg"); box.innerHTML = `<b dir="ltr">${esc(f.name)}</b><div class="fview"><pre>${esc(f.text.slice(0, 200_000))}</pre></div>`;
  void d;
}
function startEdit(el, m) {
  if (busy) { toast("רגע, המודל עוד עונה"); return; }
  const bub = el.querySelector(".ubub"), acts = el.querySelector(".uacts");
  const box = document.createElement("div"); box.className = "editbox";
  box.innerHTML = `<textarea dir="auto"></textarea><div class="ebtns"><button class="ghost sm" type="button" data-e="x">ביטול</button><button class="primary sm" type="button" data-e="ok">שליחה</button></div>`;
  const ta = box.querySelector("textarea"); ta.value = m.content;
  if (bub) bub.replaceWith(box); else el.insertBefore(box, acts);
  acts.hidden = true;
  const grow = () => { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, innerHeight * 0.4) + "px"; };
  ta.addEventListener("input", grow); setTimeout(() => { grow(); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }, 20);
  const cancel = () => renderThread();
  ta.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") { ev.preventDefault(); cancel(); }
    else if (ev.key === "Enter" && !ev.shiftKey && !ev.isComposing && (ev.ctrlKey || ev.metaKey || (!coarse.matches && S.enterSend))) { ev.preventDefault(); ok(); }
  });
  const ok = () => {
    const t = ta.value.trim(); if (!t && !(m.files && m.files.length)) return;
    const i = cur.messages.indexOf(m);
    cur.messages.splice(i);   // the edited message and everything after it are replaced
    cur.messages.push({ ...m, id: uid(), content: t, ts: Date.now() });
    cur.updated_at = nowIso();
    renderThread(); toBottom();
    generate(cur);
  };
  box.querySelector("[data-e=x]").onclick = cancel;
  box.querySelector("[data-e=ok]").onclick = ok;
}
function regenerate(m) {
  if (busy) { toast("רגע, המודל עוד עונה"); return; }
  const i = cur.messages.indexOf(m); if (i < 0) return;
  cur.messages.splice(i);
  renderThread();
  generate(cur);
}

/* ======================================================================================================
   sending and streaming
   ====================================================================================================== */
const input = $("input");
let atts = [];   // [{name, size, text}]
function autoGrow() { input.style.height = "auto"; input.style.height = Math.min(input.scrollHeight, innerHeight * 0.38) + "px"; }
function paintSend() {
  const s = $("sendBtn");
  const mine = busy && busy.chat === cur;
  s.classList.toggle("stop", !!mine);
  s.innerHTML = mine ? IC.stop : IC.send;
  s.setAttribute("aria-label", mine ? "עצירה" : "שליחה");
  s.title = mine ? "עצירה (Esc)" : "שליחה";
  s.disabled = !mine && (!!busy || (!input.value.trim() && !atts.length));
}
input.addEventListener("input", () => { autoGrow(); paintSend(); });
input.addEventListener("keydown", (e) => {
  if (e.key !== "Enter" || e.shiftKey || e.isComposing) return;
  if (e.ctrlKey || e.metaKey || (!coarse.matches && S.enterSend)) { e.preventDefault(); if (!busy) sendFromInput(); }
});
$("sendBtn").onclick = () => { if (busy && busy.chat === cur) stopNow(); else sendFromInput(); };
function stopNow() { if (busy) busy.abort.abort(); }
function sendFromInput() {
  const t = input.value.trim();
  if (!t && !atts.length) return;
  if (send(t, atts)) { input.value = ""; atts = []; paintAtts(); autoGrow(); }
}
function titleFrom(text, files) {
  const t = String(text || "").replace(/[`*_#>$\\]/g, "").replace(/\s+/g, " ").trim();
  if (t) return t.length > 52 ? t.slice(0, 50).replace(/\s+\S*$/, "") + "…" : t;
  return files && files[0] ? files[0].name : "שיחה חדשה";
}
/** Returns true if the message was taken. */
function send(text, files) {
  if (busy) { toast(busy.chat === cur ? "רגע, המודל עוד עונה" : "המודל עונה עכשיו בשיחה אחרת"); return false; }
  if (!Auth.read()) { needSignIn(); return false; }
  if (!cur) {
    const t = nowIso();
    cur = { id: uid(), title: titleFrom(text, files), pinned: false, created_at: t, updated_at: t, messages: [], dirty: true };
    chats.set(cur.id, cur); setHash();
  }
  if (cur.messages === null) { toast("השיחה עוד נטענת"); return false; }
  cur.messages.push({ id: uid(), role: "user", content: text, files: files.map((f) => ({ name: f.name, size: f.size, text: f.text })), ts: Date.now() });
  cur.updated_at = nowIso();
  renderThread(); renderList(); toBottom();
  generate(cur);
  return true;
}
function fence(text) { let f = "```"; while (text.includes(f)) f += "`"; return f; }
function userContent(m) {
  const parts = (m.files || []).map((f) => { const fc = fence(f.text); return `Attached file: ${f.name}\n${fc}${extOf(f.name)}\n${f.text}\n${fc}`; });
  if (m.content) parts.push(m.content);
  return parts.join("\n\n");
}
function historyFor(c, upto) {
  const out = [];
  for (const m of c.messages) {
    if (m === upto) break;
    const content = m.role === "user" ? userContent(m) : splitThink(m).ans;
    if (!content.trim()) continue;
    const last = out[out.length - 1];
    if (last && last.role === m.role) last.content += "\n\n" + content;   // never two turns of the same side in a row
    else out.push({ role: m.role, content });
  }
  return out;
}
async function generate(c) {
  const m = { id: uid(), role: "assistant", content: "", think: "", ts: Date.now() };
  c.messages.push(m);
  busy = { chat: c, msg: m, abort: new AbortController() };
  let el = null;
  if (cur === c) { el = aiEl(m); thread.appendChild(el); markLast(); toBottom(); }
  paintSend(); renderList();
  let raf = 0, lastPaint = 0, firstAns = 0, finished = false;
  const elNow = () => (cur === c ? thread.querySelector(`.msg[data-id="${m.id}"]`) : null);
  const paint = () => {
    raf = 0; lastPaint = performance.now();
    if (finished) return;
    const e2 = elNow(); if (!e2) return;
    const stick = nearBottom();
    paintAI(e2, m, true);
    if (stick) toBottom();
  };
  const schedule = () => { if (!raf && !finished) raf = requestAnimationFrame(() => (performance.now() - lastPaint > 70 ? paint() : (raf = 0, setTimeout(schedule, 70)))); };
  const tick = setInterval(schedule, 1000);   // the seconds counter keeps moving while the model is silent
  try {
    const end = await apiStream({ op: "aimai-chat", msgs: historyFor(c, m), persona: S.persona, temp: S.temp }, (o) => {
      if (o.r) m.think += o.r;
      if (o.t) { m.content += o.t; if (!firstAns && splitThink(m).ans) { firstAns = Date.now(); if (splitThink(m).think) m.thinkMs = firstAns - m.ts; } }
      schedule();
    }, busy.abort.signal);
    m.by = end.by || ""; m.ms = end.ms || Date.now() - m.ts; if (end.tokens) m.tokens = end.tokens; if (end.cut) m.cut = true;
    if (m.tokens && m.ms) lastSpeed = m.tokens / (m.ms / 1000);
  } catch (e) {
    if (e && e.name === "AbortError") m.stopped = true;
    else {
      m.err = errCode(e);
      if (m.err === "signin") setTimeout(needSignIn, 300);
      if (m.err === "offline" || m.err === "loading" || m.err === "network") checkModel();
    }
  }
  finished = true; clearInterval(tick); if (raf) cancelAnimationFrame(raf);
  if (!m.thinkMs && splitThink(m).think) m.thinkMs = (firstAns || Date.now()) - m.ts;
  busy = null;
  c.updated_at = nowIso();
  const e2 = elNow();
  if (e2) { paintAI(e2, m, false); markLast(); }
  paintSend(); renderList(); paintPop();
  await persist(c);
}

/* ---------- attachments: text and code files (the model reads text only for now) ---------- */
const MAX_FILE = 400_000, MAX_FILES = 8;
const BIN = /\.(png|jpe?g|gif|webp|heic|bmp|ico|tiff?|mp3|wav|ogg|m4a|mp4|mov|webm|zip|gz|7z|rar|pdf|docx?|xlsx?|pptx?|exe|dll|so|dylib|wasm|woff2?|ttf|otf)$/i;
function paintAtts() {
  const box = $("atts");
  box.hidden = !atts.length;
  box.innerHTML = atts.map((f, i) => fileChip(f, true, i)).join("");
  paintSend();
}
$("atts").addEventListener("click", (e) => { const b = e.target.closest("[data-rm]"); if (b) { atts.splice(+b.dataset.rm, 1); paintAtts(); input.focus(); } });
$("attachBtn").onclick = () => { $("fileIn").value = ""; $("fileIn").click(); };
$("fileIn").addEventListener("change", () => addFiles([...$("fileIn").files]));
async function addFiles(list) {
  let skipped = [];
  for (const f of list) {
    if (atts.length >= MAX_FILES) { toast(`אפשר לצרף עד ${MAX_FILES} קבצים`); break; }
    if (/^image\//.test(f.type) || /\.(png|jpe?g|gif|webp|heic)$/i.test(f.name)) { skipped.push("img"); continue; }
    if (BIN.test(f.name)) { skipped.push("bin"); continue; }
    if (f.size > MAX_FILE) { skipped.push("big"); continue; }
    let text = "";
    try { text = await f.text(); } catch (e) { skipped.push("bin"); continue; }
    if (/\u0000/.test(text.slice(0, 8000))) { skipped.push("bin"); continue; }
    atts.push({ name: f.name || "file.txt", size: f.size, text });
  }
  paintAtts();
  if (skipped.includes("img")) toast("תמונות יגיעו בהמשך — כרגע המודל קורא רק טקסט וקוד");
  else if (skipped.includes("big")) toast("קובץ גדול מדי (עד 400KB)");
  else if (skipped.includes("bin")) toast("אפשר לצרף רק קבצי טקסט וקוד");
  input.focus();
}
input.addEventListener("paste", (e) => { const fs = [...(e.clipboardData?.files || [])]; if (fs.length) { e.preventDefault(); addFiles(fs); } });
(function dropFiles() {
  const chat = $("chat"); let n = 0;
  chat.addEventListener("dragenter", (e) => { if (![...e.dataTransfer.types].includes("Files")) return; e.preventDefault(); n++; $("drop").hidden = false; });
  chat.addEventListener("dragover", (e) => { if ([...e.dataTransfer.types].includes("Files")) e.preventDefault(); });
  chat.addEventListener("dragleave", () => { n = Math.max(0, n - 1); if (!n) $("drop").hidden = true; });
  chat.addEventListener("drop", (e) => { e.preventDefault(); n = 0; $("drop").hidden = true; if (e.dataTransfer.files.length) addFiles([...e.dataTransfer.files]); });
})();

/* ======================================================================================================
   the conversation list
   ====================================================================================================== */
const DAY = 86_400_000;
function groupOf(c) {
  if (c.pinned) return "מוצמדות";
  const t = Date.parse(c.updated_at) || 0, d0 = new Date(); d0.setHours(0, 0, 0, 0);
  const today = d0.getTime();
  if (t >= today) return "היום";
  if (t >= today - DAY) return "אתמול";
  if (t >= today - 7 * DAY) return "7 הימים האחרונים";
  if (t >= today - 30 * DAY) return "30 הימים האחרונים";
  return "ישנות יותר";
}
function renderList() {
  const q = $("searchIn").value.trim().toLowerCase();
  let list = [...chats.values()].filter((c) => c.messages === null || c.messages.length);
  if (q) list = list.filter((c) => (c.title || "").toLowerCase().includes(q) || (c.messages || []).some((m) => (m.content || "").toLowerCase().includes(q)));
  list.sort((a, b) => (b.pinned - a.pinned) || (Date.parse(b.updated_at) - Date.parse(a.updated_at)));
  const box = $("clist");
  if (!list.length) { box.innerHTML = `<div class="cempty">${q ? "לא נמצאו שיחות" : "השיחות שלך יופיעו כאן"}</div>`; return; }
  let html = "", g = "";
  for (const c of list) {
    const gg = groupOf(c);
    if (gg !== g) { if (g) html += "</div>"; html += `<div class="cgroup"><div class="cgh">${gg}</div>`; g = gg; }
    const live = busy && busy.chat === c;
    html += `<div class="citem" data-id="${esc(c.id)}" aria-current="${cur === c}"><button class="cbtn" type="button">${c.pinned ? `<svg viewBox="0 0 24 24" class="pin"><path d="M9 4h6l-1 6 4 3v2H6v-2l4-3zM12 15v6"/></svg>` : ""}<span class="ctext">${esc(c.title || "שיחה חדשה")}</span>${live ? '<i class="busy-dot"></i>' : ""}</button><button class="cmore" type="button" aria-label="אפשרויות" aria-expanded="false">${IC.more}</button></div>`;
  }
  box.innerHTML = html + "</div>";
}
$("searchIn").addEventListener("input", renderList);
$("clist").addEventListener("click", (e) => {
  const it = e.target.closest(".citem"); if (!it) return;
  const c = chats.get(it.dataset.id); if (!c) return;
  if (e.target.closest(".cmore")) { chatMenu(c, e.target.closest(".cmore")); return; }
  openChat(c);
});
$("clist").addEventListener("dblclick", (e) => { const it = e.target.closest(".citem"); if (it && !coarse.matches) renameChat(chats.get(it.dataset.id)); });
function closeMenus() {
  const m = $("cmenu"); if (!m.hidden) { m.hidden = true; document.querySelectorAll('[aria-expanded="true"]').forEach((b) => b.setAttribute("aria-expanded", "false")); dropLayer("menu"); }
  if (!$("modelPop").hidden) { $("modelPop").hidden = true; $("modelBtn").setAttribute("aria-expanded", "false"); dropLayer("pop"); }
}
function chatMenu(c, btn) {
  closeMenus();
  const m = $("cmenu");
  m.innerHTML = `<button data-m="rename">${IC.pen}שינוי שם</button><button data-m="pin">${IC.pin}${c.pinned ? "ביטול הצמדה" : "הצמדה למעלה"}</button><button data-m="del" class="warn">${IC.trash}מחיקה</button>`;
  m.hidden = false; btn.setAttribute("aria-expanded", "true");
  const r = btn.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight;
  m.style.top = Math.min(r.bottom + 4, innerHeight - h - 8) + "px";
  m.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + "px";
  pushLayer("menu", () => { m.hidden = true; btn.setAttribute("aria-expanded", "false"); });
  m.onclick = (e) => {
    const b = e.target.closest("[data-m]"); if (!b) return;
    closeMenus();
    if (b.dataset.m === "rename") renameChat(c);
    else if (b.dataset.m === "pin") pinChat(c);
    else deleteChat(c);
  };
}
document.addEventListener("pointerdown", (e) => {
  if (!$("cmenu").hidden && !e.target.closest("#cmenu, .cmore")) closeMenus();
  if (!$("modelPop").hidden && !e.target.closest("#modelPop, #modelBtn")) closeMenus();
});
async function renameChat(c) {
  if (!c) return;
  const t = await askText("שם חדש לשיחה", c.title || "");
  if (t === null || !t || t === c.title) return;
  c.title = t.slice(0, 120); renderList(); if (cur === c) renderThread();
  await Store.put(c);
  apiJson({ op: "aimai-rename", id: c.id, title: c.title }).catch(() => { c.dirty = true; Store.put(c); });
}
async function pinChat(c) {
  c.pinned = !c.pinned; renderList(); await Store.put(c);
  apiJson({ op: "aimai-pin", id: c.id, pinned: c.pinned }).catch(() => { c.dirty = true; Store.put(c); });
}
async function deleteChat(c, quiet) {
  if (!quiet && !(await confirmBox(`למחוק את השיחה ״${c.title || "שיחה חדשה"}״?\nאי אפשר לבטל את זה.`, "מחיקה", true))) return false;
  if (busy && busy.chat === c) stopNow();
  if (c.synced || !c.dirty) {
    try { await apiJson({ op: "aimai-delete", id: c.id }); } catch (e) { if (e.code !== 404) { toast("לא הצלחתי למחוק בשרת — נסה שוב כשיש חיבור"); return false; } }
  }
  chats.delete(c.id); await Store.del(c.id);
  if (cur === c) newChat(); else renderList();
  return true;
}

/* ---------- open / new ---------- */
function setHash() { try { history.replaceState(history.state, "", cur ? "#c=" + cur.id : location.pathname + location.search); } catch (e) {} }
async function openChat(c) {
  cur = c; setHash();
  closeDrawer();
  renderThread(); renderList(); toBottom();
  if (c.messages === null || c.stale) {
    try {
      const j = await apiJson({ op: "aimai-get", id: c.id });
      if (!(busy && busy.chat === c)) {
        Object.assign(c, { title: j.chat.title, pinned: j.chat.pinned, messages: j.chat.messages || [], created_at: j.chat.created_at, updated_at: j.chat.updated_at, synced: true, dirty: false, stale: false });
        await Store.put(c);
      }
    } catch (e) {
      if (c.messages === null) { thread.innerHTML = `<div class="ecard off" style="margin-top:18vh"><div><b>לא הצלחתי לטעון את השיחה</b><br>אין חיבור לשרת במק כרגע.</div></div>`; return; }
    }
    if (cur === c) { renderThread(); toBottom(); }
  }
  if (!coarse.matches) input.focus({ preventScroll: true });
}
function newChat() {
  cur = null; setHash(); atts = []; paintAtts();
  closeDrawer(); renderThread(); renderList();
  if (!coarse.matches) input.focus();
}
$("newChat").onclick = newChat; $("newChat2").onclick = newChat; $("newChat3").onclick = newChat;

/* ---------- saving: the device first, then the server ---------- */
async function persist(c) {
  c.dirty = true;
  await Store.put(c);
  await pushChat(c);
}
async function pushChat(c) {
  if (!Auth.read() || !c.messages) return;
  try {
    await apiJson({ op: "aimai-save", chat: { id: c.id, title: c.title, pinned: !!c.pinned, messages: c.messages, created_at: c.created_at, updated_at: c.updated_at } });
    c.dirty = false; c.synced = true; await Store.put(c);
  } catch (e) { /* stays dirty: sent again on the next sync */ }
}
let syncing = false;
async function syncList() {
  if (syncing || !Auth.read()) return;
  syncing = true;
  try {
    const j = await apiJson({ op: "aimai-list" });
    const seen = new Set();
    for (const r of j.chats || []) {
      seen.add(r.id);
      const l = chats.get(r.id);
      if (!l) chats.set(r.id, { ...r, messages: null, synced: true });
      else if (!l.dirty && Date.parse(r.updated_at) > Date.parse(l.updated_at || 0)) Object.assign(l, { title: r.title, pinned: r.pinned, updated_at: r.updated_at, stale: true, synced: true });
      else if (!l.dirty) l.synced = true;
    }
    for (const [id, l] of [...chats]) {
      if (seen.has(id) || (busy && busy.chat === l)) continue;
      if (l.dirty) pushChat(l);
      else if (l.synced) { chats.delete(id); Store.del(id); if (cur === l) newChat(); }   // deleted on another device
    }
    renderList();
    if (cur && (cur.stale || cur.messages === null) && !(busy && busy.chat === cur)) openChat(cur);
  } catch (e) {
    if (e.code === 401) paintAccount();
  } finally { syncing = false; }
}

/* ======================================================================================================
   the model's status pill
   ====================================================================================================== */
const STATE_TXT = { online: "זמין", slow: "איטי", offline: "לא זמין", checking: "בודק…" };
let statusT = null;
async function checkModel() {
  clearTimeout(statusT);
  try {
    const j = await apiJson({ op: "aimai-hello" }, undefined, false);
    lastStatus = j.model || { state: "offline" };
    lastStatus.owner = j.owner; lastStatus.signedIn = j.signedIn;
  } catch (e) { lastStatus = { state: "offline", noServer: true }; }
  paintPop();
  statusT = setTimeout(checkModel, lastStatus.state === "online" ? 45_000 : 20_000);
}
function paintPop() {
  const st = lastStatus.state || "checking";
  let txt = STATE_TXT[st] || st;
  if (st === "slow" && lastStatus.why === "loading") txt = "נטען…";
  if (st === "slow" && lastStatus.why === "busy") txt = "עסוק";
  for (const [p, t] of [["pill", "pillTxt"], ["pill2", "pill2Txt"]]) { $(p).dataset.state = st; $(t).textContent = txt; }
  $("popName").textContent = lastStatus.name || "Qwen3.5-9B · fine-tune";
  $("popMs").textContent = lastStatus.ms != null && st !== "offline" ? lastStatus.ms + " ms" : "—";
  $("popSpeed").textContent = lastSpeed ? lastSpeed.toFixed(1) + " טוקנים/שנ׳" : "—";
  $("popNote").textContent = lastStatus.noServer ? "אין חיבור לשרת של AIM במק." :
    st === "offline" ? "המודל לא רץ כרגע על המק (הוא עדיין באימון). השיחות שלך שמורות, ואפשר לקרוא אותן." :
    st === "slow" ? (lastStatus.why === "loading" ? "המודל עולה עכשיו — זה לוקח כמה רגעים." : lastStatus.why === "busy" ? "המודל עונה כרגע לבקשה אחרת." : "המודל עונה לאט כרגע.") : "";
}
$("modelBtn").onclick = () => {
  const p = $("modelPop");
  if (!p.hidden) { closeMenus(); return; }
  closeMenus();
  const tr = $("top").getBoundingClientRect(), br = $("modelBtn").getBoundingClientRect();
  p.style.insetInlineStart = Math.max(8, tr.right - br.right) + "px";
  p.hidden = false; $("modelBtn").setAttribute("aria-expanded", "true");
  pushLayer("pop", () => { p.hidden = true; $("modelBtn").setAttribute("aria-expanded", "false"); });
  paintPop();
};
$("popRecheck").onclick = () => { lastStatus = { ...lastStatus, state: "checking" }; paintPop(); checkModel(); };
document.addEventListener("visibilitychange", () => { if (!document.hidden) { checkModel(); syncList(); } });
addEventListener("online", () => { checkModel(); syncList(); });

/* ======================================================================================================
   sidebar / drawer
   ====================================================================================================== */
function openDrawer() { if (app.classList.contains("drawer")) return; app.classList.add("drawer"); pushLayer("drawer", () => app.classList.remove("drawer")); }
function closeDrawer() { if (!app.classList.contains("drawer")) return; app.classList.remove("drawer"); dropLayer("drawer"); }
function paintSide() { app.classList.toggle("side-hidden", !narrow.matches && !!S.sideHidden); }
$("sideOpen").onclick = () => { if (narrow.matches) openDrawer(); else { S.sideHidden = false; paintSide(); } };
$("sideClose").onclick = () => { if (narrow.matches) closeDrawer(); else { S.sideHidden = true; paintSide(); } };
$("scrim").onclick = closeDrawer;
narrow.addEventListener?.("change", () => { closeDrawer(); paintSide(); });
paintSide();
(function swipe() {
  let x0 = null, y0 = 0, mode = "";
  addEventListener("touchstart", (e) => {
    if (!narrow.matches || e.touches.length !== 1) return;
    const t = e.touches[0];
    if (app.classList.contains("drawer")) { mode = "close"; x0 = t.clientX; y0 = t.clientY; }
    else if (t.clientX > innerWidth - 24) { mode = "open"; x0 = t.clientX; y0 = t.clientY; }
  }, { passive: true });
  addEventListener("touchmove", (e) => {
    if (x0 === null) return;
    const t = e.touches[0], dx = t.clientX - x0, dy = Math.abs(t.clientY - y0);
    if (dy > 40) { x0 = null; return; }
    if (mode === "open" && dx < -50) { openDrawer(); x0 = null; }
    if (mode === "close" && dx > 60) { closeDrawer(); x0 = null; }
  }, { passive: true });
  addEventListener("touchend", () => { x0 = null; }, { passive: true });
})();

/* ======================================================================================================
   settings + account
   ====================================================================================================== */
function paintAccount() {
  const em = Auth.email();
  $("acctName").textContent = em || "לא מחובר";
  $("acctSub").textContent = em ? "הגדרות" : "כניסה לחשבון AIM";
  $("avatar").textContent = em ? em[0].toUpperCase() : "?";
  $("acctTxt").innerHTML = em ? `מחובר: <bdi dir="ltr">${esc(em)}</bdi>` : "לא מחובר";
  $("acctBtn").textContent = em ? "יציאה" : "כניסה";
}
function paintSettings() {
  paintAccount(); applyFont();
  $("thinkOpen").checked = !!S.thinkOpen; $("enterSend").checked = !!S.enterSend;
  $("persona").value = S.persona || ""; $("temp").value = S.temp;
  $("verTxt").textContent = "AIM AI " + VERSION;
  $("hintKey").hidden = !S.enterSend;
}
$("acctRow").onclick = () => { closeDrawer(); if (Auth.email()) { paintSettings(); openModal("setModal"); } else needSignIn(); };
$("fontMinus").onclick = () => { S.font = Math.max(13, S.font - 1); applyFont(); };
$("fontPlus").onclick = () => { S.font = Math.min(22, S.font + 1); applyFont(); };
$("thinkOpen").onchange = (e) => { S.thinkOpen = e.target.checked; };
$("enterSend").onchange = (e) => { S.enterSend = e.target.checked; $("hintKey").hidden = !S.enterSend; };
$("persona").addEventListener("input", (e) => { S.persona = e.target.value.slice(0, 4000); });
$("personaChips").onclick = (e) => { const b = e.target.closest("[data-p]"); if (!b) return; const p = $("persona"); p.value = (p.value.trim() ? p.value.trim() + "\n" : "") + b.dataset.p; S.persona = p.value; };
$("temp").addEventListener("input", (e) => { S.temp = Number(e.target.value); });
$("acctBtn").onclick = async () => {
  if (Auth.email()) {
    if (!(await confirmBox("לצאת מהחשבון? זה מוציא גם מאפליקציית AIM במכשיר הזה.", "יציאה", true))) return;
    Auth.write(null); paintAccount();
  } else { closeModal("setModal"); needSignIn(); }
};
$("wipeBtn").onclick = async () => {
  const all = [...chats.values()];
  if (!all.length) { toast("אין שיחות למחוק"); return; }
  if (!(await confirmBox(`למחוק את כל ${all.length} השיחות, גם מהשרת?\nאי אפשר לבטל את זה.`, "מחיקת הכול", true))) return;
  let fail = 0;
  for (const c of all) if (!(await deleteChat(c, true))) fail++;
  toast(fail ? `${fail} שיחות לא נמחקו — אין חיבור` : "כל השיחות נמחקו");
};
function needSignIn() { $("signErr").hidden = true; $("signEmail").value = Auth.email() || $("signEmail").value; openModal("signModal"); }
$("signForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const b = $("signGo"); b.disabled = true; $("signErr").hidden = true;
  try {
    await Auth.grant("password", { email: $("signEmail").value.trim(), password: $("signPass").value });
    $("signPass").value = "";
    closeModal("signModal"); paintAccount(); toast("נכנסת לחשבון"); syncList(); checkModel();
  } catch (err) {
    $("signErr").textContent = err.message === "bad-login" ? "האימייל או הסיסמה לא נכונים." : "אין חיבור לשרת. נסה שוב.";
    $("signErr").hidden = false;
  }
  b.disabled = false;
});


/* ---------- theme: dark by default; light; or the device's choice ---------- */
const lightMq = matchMedia("(prefers-color-scheme: light)");
const themePref = () => { try { return localStorage.getItem("aimai-theme") || "dark"; } catch (e) { return "dark"; } };
function applyTheme() {
  const pref = themePref(), t = pref === "system" ? (lightMq.matches ? "light" : "dark") : pref;
  document.documentElement.dataset.theme = t;
  document.querySelector('meta[name="theme-color"]').content = t === "light" ? "#ffffff" : "#000000";
  document.querySelectorAll("#themeSeg button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === pref)));
  marks.recolor();
}
document.querySelectorAll("#themeSeg button").forEach((b) => { b.onclick = () => { try { localStorage.setItem("aimai-theme", b.dataset.v); } catch (e) {} applyTheme(); }; });
lightMq.addEventListener?.("change", () => { if (themePref() === "system") applyTheme(); });
applyTheme();

/* ---------- keyboard ---------- */
document.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && (k === "o" || e.code === "KeyO")) { e.preventDefault(); newChat(); return; }
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && (k === "s" || e.code === "KeyS")) { e.preventDefault(); $(app.classList.contains("side-hidden") || narrow.matches ? "sideOpen" : "sideClose").click(); return; }
  if (e.key === "Escape") {
    if (dlgClose) return;
    if (layers.length) { const top = layers[layers.length - 1]; if (top.name === "menu" || top.name === "pop") closeMenus(); else if (top.name === "drawer") closeDrawer(); else closeModal(top.name); return; }
    if (busy && busy.chat === cur) { stopNow(); return; }
  }
  if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && !coarse.matches && document.activeElement === document.body && !layers.length) input.focus();
});

/* ======================================================================================================
   start
   ====================================================================================================== */
(async function start() {
  $("brandSpark").className = "bspark";
  try { for (const c of await Store.all()) chats.set(c.id, c); } catch (e) { toast("אין גישה לאחסון במכשיר — השיחות יישמרו רק בשרת"); }
  const h = (location.hash.match(/^#c=([A-Za-z0-9_-]+)/) || [])[1];
  if (h && chats.has(h)) cur = chats.get(h);
  paintSettings(); renderList(); renderThread(); toBottom();
  requestAnimationFrame(() => { const sp = $("splash"); sp.classList.add("gone"); setTimeout(() => sp.remove(), 600); });
  checkModel();
  if (Auth.read()) await syncList(); else setTimeout(needSignIn, 500);
  if (h && !cur && chats.has(h)) openChat(chats.get(h));
  if (!coarse.matches) input.focus({ preventScroll: true });
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    const had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (had && !busy) location.reload(); });   // a new version took over
    navigator.serviceWorker.register("sw.js").then((r) => r.update()).catch(() => {});
  }
})();
