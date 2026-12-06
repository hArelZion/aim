/* Atlas app — main: sign-in, the cloud API, live data (control rows over Realtime), Talk, Builds, Memory, Settings.
   One account (the AIM owner), so Safari shares AIM's session; the home-screen app signs in once. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const APP_VERSION = "20261206.1537";
  const SUPABASE_URL = "https://wvadithsiwigftezhuzi.supabase.co";
  const SUPABASE_KEY = "sb_publishable_F2AyuOu523RP37Rhg3GeXw_5TNmRVxk";   // public by design; data is locked to one account
  const FN = /atlas-staging/.test(location.pathname) || /localhost|127\.0\.0\.1/.test(location.hostname) ? "atlas-staging" : "atlas";
  const API = SUPABASE_URL + "/functions/v1/" + FN;
  const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };

  // ------------------------------------------------------------------ words
  const T = {
    he: {
      signinLead: "העוזר האישי שלך. מתחברים פעם אחת עם חשבון AIM.", email: "אימייל", password: "סיסמה", signIn: "התחברות", signinBad: "האימייל או הסיסמה לא נכונים.",
      pcOnline: "המחשב מחובר", offline: "אין רשת", tTalk: "דיבור", tBuilds: "בניות", tMemory: "זיכרון", tSettings: "הגדרות",
      talk: "דברו עם Atlas", keyboard: "מקלדת", vision: "מצלמה", send: "שליחה", flip: "החלפת מצלמה", typePh: "כתבו ל-Atlas…",
      sIdle: "הקישו על המיקרופון כדי לדבר", sConnecting: "מתחבר…", sListening: "מקשיב…", sThinking: "חושב…", sSpeaking: "מדבר…", sError: "החיבור נפל. נסו שוב.",
      q1: "תבנה לי אתר", q2: "מה מזג האוויר?", q3: "מה אתה יודע עליי?", q4: "מה קורה במחשב?", q5: "תספר לי משהו מעניין",
      wardrobe: "חדר הלבשה", wardrobeSub: "אותם סקינים כמו ב-Jarvis, ועוד אחד רק של Atlas.",
      audioMode: "מצב שמע (אם הקול נשמע חלש)", audioA: "רגיל", audioB: "רמקול",
      buildsSet: "בניית אתרים", builder: "מי בונה", bFast: "מהיר", bSmart: "חכם", bClaude: "Claude במחשב",
      toClaude: "נשלח ל-Claude במחשב. הקישור יגיע ב-AIM.", noLimit: "ללא הגבלה", buildTime: "זמן מקסימלי", buildOpen: "פתיחת הקוד", oAsk: "לשאול אותי", oAuto: "אוטומטי", notify: "התראות על בנייה מ-Siri", huge: "ענק (אלפי שורות)", pQueued: "בתור…", pBrief: "מתכנן את האתר…", pCode: "כותב קוד…", pCheck: "בודק…", pPublish: "מעלה ל-GitHub…", pLive: "עולה לאוויר…", photoDefault: "תוסיף את התמונה הזאת לאתר במקום הכי מתאים", notifyOn: "הפעלה", notifyDone: "פועל", notifyNo: "צריך לפתוח את Atlas ממסך הבית", sec: " שנ׳", min2: "2 דק׳",
      qTr: "🌐 מתרגם חי", sTranslating: "מתרגם: מדברים עברית או אנגלית", classicOn: "הקול החי לא זמין, עובר לקול רגיל", micEmpty: "לא שמעתי. נסו שוב.",
      buildQ: "מה לבנות?", buildPh: "למשל: אתר למסעדת סושי בתל אביב, עם תפריט אומקסה והזמנת מקום", build: "בנה", gallery: "הגלריה", sites: "אתרים",
      idea1: "דף נחיתה לבית קפה", idea2: "פורטפוליו לצלמת", idea3: "משחק זיכרון צבעוני", idea4: "אתר חתונה",
      aboutYou: "עליך", places: "מקומות", recent: "השיחה האחרונה", add: "הוספה", clear: "ניקוי", noFacts: "Atlas עוד לא יודע עליך כלום. אמרו לו \"תזכור ש…\".",
      noPlaces: "אין מקומות שמורים. אמרו ל-Siri: \"Atlas, תשמור את המקום הזה בתור חניה\".", noHist: "אין שיחה מהעשרים דקות האחרונות.", addFactQ: "מה Atlas צריך לזכור?",
      voice: "קול", language: "שפת דיבור", address: "פנייה בעברית", liveModel: "מודל קולי", appearance: "מראה", theme: "ערכת צבעים", uiLang: "שפת הממשק",
      auto: "אוטומטי", male: "זכר", female: "נקבה", plural: "רבים", dark: "כהה", light: "בהיר", fast: "מהיר",
      siriTitle: "Siri", siriHow: "\"Hey Siri, Atlas\" מפעיל את Atlas מכל מקום, גם מהמסך הנעול. אותו זיכרון, אותם אתרים.",
      siriLast: "שימוש אחרון דרך Siri: ", siriNever: "עוד לא היה שימוש דרך Siri בגרסה החדשה.",
      computer: "המחשב", pcOn: "המחשב מחובר. Claude ", pcIdle: "פנוי לעבודה.", pcWork: "עובד: ", pcOff: "הקו למחשב כבוי כרגע. בניות בענן עובדות גם בלעדיו.",
      about: "אודות", install: "התקנת האפליקציה", signOut: "התנתקות",
      preview: "תצוגה", open: "פתיחה", share: "שיתוף", editVoice: "עריכה", replay: "הצגה חוזרת", apply: "שנה", editPh: "מה לשנות? למשל: כותרת כהה יותר",
      minimize: "מזעור", close: "סגירה", goingLive: "עולה לאוויר… (GitHub Pages)", pagesSlow: "GitHub Pages עדיין מפרסם. אפשר כבר לפתוח.", buildFailed: "הבנייה נכשלה",
      replaying: "הצגה חוזרת של הקוד האמיתי", copied: "הקישור הועתק", building: "בונה", built: "מוכן: ", tapWatch: "הקישו לצפייה", needSignin: "צריך להתחבר",
      micDenied: "אין גישה למיקרופון. אפשרו אותה בהגדרות הדפדפן.", camDenied: "אין גישה למצלמה.", timerDone: "הטיימר הסתיים", newBadge: "חדש", jarvis: "Jarvis",
      daysAgo: "לפני %d ימים", hoursAgo: "לפני %d שעות", minAgo: "לפני %d דקות", justNow: "עכשיו", yesterday: "אתמול", noSites: "עוד אין אתרים. בקשו מ-Atlas לבנות משהו.",
      liveFail: "הקול החי לא זמין כרגע. אפשר לכתוב, או לנסות שוב בעוד רגע.", tapToOpen: "פתיחה: ", call: "התקשרות ל", wa: "וואטסאפ", nav: "ניווט", music: "מוזיקה",
      deleteFact: "מחיקה", version: "גרסה ", health: "המוח בענן: ", healthy: "תקין", down: "לא עונה",
    },
    en: {
      signinLead: "Your personal assistant. Sign in once with your AIM account.", email: "Email", password: "Password", signIn: "Sign in", signinBad: "Wrong email or password.",
      pcOnline: "PC online", offline: "Offline", tTalk: "Talk", tBuilds: "Builds", tMemory: "Memory", tSettings: "Settings",
      talk: "Talk to Atlas", keyboard: "Keyboard", vision: "Camera", send: "Send", flip: "Flip camera", typePh: "Message Atlas…",
      sIdle: "Tap the mic to talk", sConnecting: "Connecting…", sListening: "Listening…", sThinking: "Thinking…", sSpeaking: "Speaking…", sError: "Connection lost. Try again.",
      q1: "Build me a website", q2: "What's the weather?", q3: "What do you know about me?", q4: "What's my computer doing?", q5: "Tell me something interesting",
      wardrobe: "Wardrobe", wardrobeSub: "The same skins as Jarvis, plus one that is Atlas's alone.",
      audioMode: "Audio mode (if the voice is quiet)", audioA: "Normal", audioB: "Speaker",
      buildsSet: "Building sites", builder: "Who builds", bFast: "Fast", bSmart: "Smart", bClaude: "Claude on PC",
      toClaude: "Sent to Claude on your computer. The link will come in AIM.", noLimit: "No limit", buildTime: "Time limit", buildOpen: "Open the code", oAsk: "Ask me", oAuto: "Automatic", notify: "Alerts for Siri builds", huge: "Huge (thousands of lines)", pQueued: "Queued…", pBrief: "Planning the site…", pCode: "Writing code…", pCheck: "Checking…", pPublish: "Uploading to GitHub…", pLive: "Going live…", photoDefault: "Add this photo to the site where it fits best", notifyOn: "Turn on", notifyDone: "On", notifyNo: "Open Atlas from the home screen first", sec: " s", min2: "2 min",
      qTr: "🌐 Live interpreter", sTranslating: "Interpreting: speak Hebrew or English", classicOn: "Live voice is unavailable, using classic voice", micEmpty: "I didn't hear anything. Try again.",
      buildQ: "What should I build?", buildPh: "e.g. a site for a sushi bar in Tel Aviv with an omakase menu and reservations", build: "Build", gallery: "Gallery", sites: "sites",
      idea1: "Coffee shop landing page", idea2: "Photographer portfolio", idea3: "Colorful memory game", idea4: "Wedding website",
      aboutYou: "About you", places: "Places", recent: "Recent conversation", add: "Add", clear: "Clear", noFacts: "Atlas doesn't know anything about you yet. Say \"remember that…\".",
      noPlaces: "No saved places. Tell Siri: \"Atlas, save this spot as parking\".", noHist: "No conversation in the last 20 minutes.", addFactQ: "What should Atlas remember?",
      voice: "Voice", language: "Speaking language", address: "Hebrew address form", liveModel: "Voice model", appearance: "Appearance", theme: "Theme", uiLang: "App language",
      auto: "Auto", male: "Male", female: "Female", plural: "Plural", dark: "Dark", light: "Light", fast: "Fast",
      siriTitle: "Siri", siriHow: "\"Hey Siri, Atlas\" starts Atlas from anywhere, even the lock screen. Same memory, same sites.",
      siriLast: "Last used through Siri: ", siriNever: "No Siri use of the new version yet.",
      computer: "Computer", pcOn: "The computer is on. Claude is ", pcIdle: "free for a job.", pcWork: "working: ", pcOff: "The computer line is off right now. Cloud builds work without it.",
      about: "About", install: "Install the app", signOut: "Sign out",
      preview: "Preview", open: "Open", share: "Share", editVoice: "Edit", replay: "Replay", apply: "Change", editPh: "What should change? e.g. a darker header",
      minimize: "Minimize", close: "Close", goingLive: "Going live… (GitHub Pages)", pagesSlow: "GitHub Pages is still publishing. You can open it already.", buildFailed: "The build failed",
      replaying: "Replaying the real code", copied: "Link copied", building: "Building", built: "Ready: ", tapWatch: "tap to watch", needSignin: "Please sign in",
      micDenied: "No microphone access. Allow it in the browser settings.", camDenied: "No camera access.", timerDone: "Timer done", newBadge: "new", jarvis: "Jarvis",
      daysAgo: "%d days ago", hoursAgo: "%d hours ago", minAgo: "%d min ago", justNow: "just now", yesterday: "yesterday", noSites: "No sites yet. Ask Atlas to build something.",
      liveFail: "Live voice isn't available right now. You can type, or try again in a moment.", tapToOpen: "Open: ", call: "Call ", wa: "WhatsApp", nav: "Directions", music: "Music",
      deleteFact: "Delete", version: "Version ", health: "Cloud brain: ", healthy: "healthy", down: "not answering",
    },
  };
  let ui = store.get("atlas-ui", (navigator.language || "he").toLowerCase().startsWith("he") ? "he" : "en");
  const t = (k) => (T[ui] && T[ui][k]) || T.en[k] || k;
  function applyLang() {
    document.documentElement.lang = ui; document.documentElement.dir = ui === "he" ? "rtl" : "ltr";
    document.querySelectorAll("[data-t]").forEach((n) => { n.textContent = t(n.dataset.t); });
    document.querySelectorAll("[data-ph]").forEach((n) => { n.placeholder = t(n.dataset.ph); });
    document.querySelectorAll("[data-t-aria]").forEach((n) => n.setAttribute("aria-label", t(n.dataset.tAria)));
    renderQuick(); renderIdeas(); paintState(); renderSettings(); renderMemory(); renderGallery(); renderPc();
  }
  function applyTheme() { document.documentElement.dataset.theme = store.get("atlas-theme", "auto"); }
  applyTheme();
  // The app's height (CSS --app-h): the layout viewport, or the visual viewport while the keyboard is up (also --kb-h,
  // which the home-screen app's CSS uses; otherwise that app is sized by CSS alone, see app.css "iOS 26").
  function fitHeight() {
    const vv = window.visualViewport, root = document.documentElement.style;
    const typing = vv && vv.height < innerHeight * 0.8 && /INPUT|TEXTAREA/.test((document.activeElement || {}).tagName || "");
    root.setProperty("--app-h", (typing ? vv.height : innerHeight) + "px");
    if (typing) root.setProperty("--kb-h", vv.height + "px"); else root.removeProperty("--kb-h");
  }
  fitHeight();
  setTimeout(() => {   // what the iPhone really gives the app (to fix the band at the bottom of the home-screen app)
    try {
      const probe = document.createElement("div");
      probe.style.cssText = "position:fixed;left:0;bottom:0;width:1px;height:env(safe-area-inset-bottom);top:env(safe-area-inset-top);visibility:hidden";
      document.body.append(probe);
      const pr = probe.getBoundingClientRect(), app = $("app").getBoundingClientRect(), tabs = $("tabs").getBoundingClientRect();
      const d = { at: new Date().toISOString(), ua: navigator.userAgent.slice(0, 120), standalone: !!navigator.standalone, dm: matchMedia("(display-mode: standalone)").matches,
        innerH: innerHeight, innerW: innerWidth, outerH: outerHeight, screenH: screen.height, screenW: screen.width, dpr: devicePixelRatio,
        vvH: window.visualViewport ? Math.round(visualViewport.height) : null, docH: document.documentElement.clientHeight, bodyH: document.body.clientHeight,
        safeTop: Math.round(pr.top), probeBottom: Math.round(pr.bottom), appTop: Math.round(app.top), appBottom: Math.round(app.bottom), tabsBottom: Math.round(tabs.bottom),
        appH: getComputedStyle(document.documentElement).getPropertyValue("--app-h"), v: 3, dvh: (() => { const x = document.createElement("div"); x.style.cssText = "position:absolute;height:100dvh;width:1px"; document.body.append(x); const h = x.offsetHeight; x.style.height = "100lvh"; const l = x.offsetHeight; x.remove(); return [h, l]; })() };
      probe.remove();
      if (d.standalone || d.dm) sb.from("control").upsert({ id: "atlas_diag", data: d }).then(() => {}, () => {});
    } catch (e) {}
  }, 4000);
  window.addEventListener("resize", fitHeight);

  // ---- skins: the Jarvis wardrobe (same JSON skins and reactors as the Jarvis app) + Atlas's own "Aurora" orb
  const ATLAS_SKIN = { id: "atlas", name: "Atlas", tagline_he: "הסקין של Atlas: הילת זוהר סגול-טורקיז-מנטה שנושמת איתך.", tagline_en: "Atlas's own: a violet-cyan-mint aurora that breathes with you.", a: "#2a2272", b: "#07080C", c: "61,255,181", light: false };
  let skinKeys = [];
  async function applySkin(id) {
    const root = document.documentElement.style;
    skinKeys.forEach((k) => root.removeProperty(k)); skinKeys = [];
    document.body.classList.remove("light");
    if (!id || id === "atlas") {
      document.body.dataset.skin = "atlas";
      document.documentElement.style.colorScheme = "";
      const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = "#07080C";
      window.Orb && window.Orb.useSkin(null);
    } else {
      try {
        const skin = await (await fetch("skins/" + id + ".json", { cache: "no-cache" })).json();
        skin.id = id;
        Skin.assetBase = "";   // reactors.js: the skins' pictures (the mouth) sit beside this page
        const P = Skin.apply(skin), t = skin.tokens || {};
        const rgb = (v, d) => "rgb(" + (v || d) + ")";
        const map = {   // Atlas's tokens, from the Jarvis tokens
          "--night": t["--bg"], "--panel": "rgba(" + (t["--ink"] || "255,255,255") + ",.06)", "--panel-2": "rgba(" + (t["--ink"] || "255,255,255") + ",.1)",
          "--line": t["--edge"] || "rgba(255,255,255,.12)", "--ink": t["--hi"] || t["--text"], "--muted": t["--muted"],
          "--a1": rgb(t["--c"], "63,208,255"), "--a2": t["--c-hi"] || rgb(t["--c"], "63,208,255"), "--a3": rgb(t["--g"], "62,240,168"),
          "--warn": rgb(t["--r"], "255,84,112"), "--ok": rgb(t["--g"], "62,240,168"), "--font": t["--ui"], "--disp": t["--disp"],
        };
        for (const [k, v] of Object.entries(map)) if (v) { root.setProperty(k, v); skinKeys.push(k); }
        skinKeys.push(...Object.keys(t));
        document.documentElement.style.colorScheme = skin.light ? "light" : "dark";
        document.body.dataset.skin = id;
        window.Orb && window.Orb.useSkin(makeReactor((skin.reactor || {}).renderer, skin.reactor), P);
        const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = t["--bg"] || "#07080C";
      } catch (e) { console.warn("skin", e); document.body.dataset.skin = "atlas"; }
    }
    store.set("atlas-skin", id || "atlas");
    renderWardrobe();
  }
  function syncSkin() { const k = (rows.atlas_settings || {}).skin; if (k && k !== document.body.dataset.skin) applySkin(k); }
  let skinList = null;
  async function renderWardrobe() {
    const grid = $("sgrid"); if (!grid) return;
    if (!skinList) { try { skinList = await (await fetch("skins/index.json", { cache: "no-cache" })).json(); } catch (e) { skinList = []; } }
    const cur = document.body.dataset.skin || "atlas";
    grid.replaceChildren();
    [ATLAS_SKIN, ...skinList].forEach((k) => {
      const b = el("button", "skin" + (k.light ? " lt" : "") + (k.id === cur ? " cur" : "")); b.type = "button";
      b.style.background = k.id === "atlas" ? "radial-gradient(70% 70% at 70% 30%, rgba(46,197,255,.55), transparent 60%), linear-gradient(140deg, #7C5CFF, #07080C 75%)" : `linear-gradient(140deg, ${k.a}, ${k.b || k.bg})`;
      const dot = el("i"); dot.style.background = k.id === "atlas" ? "linear-gradient(120deg,#7C5CFF,#2EC5FF,#3DFFB5)" : `rgb(${k.c})`; dot.style.boxShadow = `0 0 18px rgb(${k.c})`;
      const tag = k.id === "atlas" ? (ui === "he" ? k.tagline_he : k.tagline_en) : k.tagline || "";
      const s = el("small", null, tag); s.dir = "auto";
      b.append(dot, el("b", null, k.name), s);
      b.onclick = () => { applySkin(k.id); setCloud({ skin: k.id }); };   // the choice follows you to your other devices
      grid.append(b);
    });
  }
  window.addEventListener("orientationchange", () => setTimeout(fitHeight, 300));
  if (window.visualViewport) visualViewport.addEventListener("resize", fitHeight);
  document.addEventListener("focusin", () => setTimeout(fitHeight, 300));
  document.addEventListener("focusout", () => setTimeout(fitHeight, 300));

  applySkin(store.get("atlas-skin", "atlas"));
  // the wardrobe opens only from its small button at the end of Settings, or with "C3PO" (voice, typed, Siri)
  function openWardrobe(show = true) {
    const w = $("wardrobe"); if (!w) return;
    w.hidden = !show; $("wardrobeBtn").setAttribute("aria-expanded", String(show));
    if (show) { if (typeof go === "function") go("settings"); renderWardrobe(); setTimeout(() => w.scrollIntoView({ behavior: "smooth", block: "start" }), 80); }
  }
  $("wardrobeBtn").addEventListener("click", () => openWardrobe($("wardrobe").hidden));
  const C3PO = /\bc\s*-?\s*3\s*-?\s*p\s*-?\s*o\b|\bsee three p\.? ?o\b|סי.?3.?פי.?או|סי ת'?רי פי או/i;

  // ------------------------------------------------------------------ toast
  let toastT = 0;
  function toast(msg, ms = 2600) { const n = $("toast"); n.textContent = msg; n.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { n.hidden = true; }, ms); }

  // ------------------------------------------------------------------ auth + API
  let session = null;
  async function token() {
    const { data } = await sb.auth.getSession();
    session = data.session;
    return session && session.access_token;
  }
  async function api(body) {
    const tok = await token();
    if (!tok) throw new Error(t("needSignin"));
    const r = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + tok }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    if (d.status && d.status >= 400) throw new Error(d.error || d.say || "error " + d.status);
    return d;
  }
  $("signinForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    $("signinMsg").textContent = "…";
    const { error } = await sb.auth.signInWithPassword({ email: $("email").value.trim(), password: $("password").value });
    $("signinMsg").textContent = error ? t("signinBad") : "";
  });
  sb.auth.onAuthStateChange((_ev, s) => show(!!s));
  let started = false;
  function show(on) {
    $("signin").hidden = on; $("app").hidden = !on;
    if (on && !started) { started = true; boot(); }
  }

  // ------------------------------------------------------------------ live data: control rows
  const rows = {};
  const listeners = new Map();   // row id -> Set(cb)
  const ROW_IDS = ["atlas_settings", "atlas_mem", "atlas_hist", "atlas_sites", "jarvis_projects", "atlas_active", "atlas_debug", "status", "watcher", "settings", "pc"];
  async function loadRows() {
    const { data } = await sb.from("control").select("id,data").in("id", ROW_IDS);
    (data || []).forEach((r) => { rows[r.id] = r.data || {}; });
    renderAll();
  }
  function onRow(r) {
    if (!r || !r.id) return;
    const same = JSON.stringify(rows[r.id]) === JSON.stringify(r.data || {});   // our own save coming back: nothing to redraw
    rows[r.id] = r.data || {};
    if (same && r.id === "atlas_settings") return;
    (listeners.get(r.id) || []).forEach((cb) => { try { cb(rows[r.id]); } catch (e) {} });
    if (r.id === "atlas_sites" || r.id === "jarvis_projects") renderGallery();
    if (r.id === "atlas_mem" || r.id === "atlas_hist") renderMemory();
    if (r.id === "atlas_active") { paintPill(); paintPending(); }
    if (["status", "watcher", "settings", "pc"].includes(r.id)) renderPc();
    if (r.id === "atlas_settings") { renderSettings(); syncSkin(); }
    if (r.id === "atlas_debug") renderSiri();
  }
  let lastEvent = 0;
  function subscribe() {
    // Only our own rows: an unfiltered table subscription gets every write in `control` (camera frames, AIM rows),
    // and that Realtime traffic counts against the free egress quota.
    sb.channel("atlas-app").on("postgres_changes", { event: "*", schema: "public", table: "control", filter: "id=in.(" + ROW_IDS.join(",") + ")" }, (p) => {
      lastEvent = Date.now();
      if (p.new && ROW_IDS.includes(p.new.id)) onRow(p.new);
    }).subscribe((st) => { if (st === "SUBSCRIBED") loadRows(); });
  }
  const rowChannels = new Map();   // extra row id (a build) -> its own filtered channel
  function listen(id, cb) {
    if (!listeners.has(id)) listeners.set(id, new Set());
    listeners.get(id).add(cb);
    if (!ROW_IDS.includes(id) && !rowChannels.has(id)) {
      rowChannels.set(id, sb.channel("atlas-row-" + id).on("postgres_changes", { event: "*", schema: "public", table: "control", filter: "id=eq." + id }, (p) => {
        lastEvent = Date.now();
        if (p.new) onRow(p.new);
      }).subscribe());
    }
    return () => {
      const s = listeners.get(id);
      if (s) { s.delete(cb); if (!s.size) { listeners.delete(id); const ch = rowChannels.get(id); if (ch) { sb.removeChannel(ch); rowChannels.delete(id); } } }
    };
  }
  /** Theater feed: realtime events, plus a quiet poll whenever they pause (network switches, sleeping sockets). */
  function feed(id, cb) {
    const key = "atlas_build-" + id;
    let lastAt = 0;
    const got = (d) => { lastAt = Date.now(); cb(d); };
    const off = listen(key, got);
    const pull = async () => {
      const { data } = await sb.from("control").select("data").eq("id", key).maybeSingle();
      if (data && data.data) { rows[key] = data.data; got(data.data); }
    };
    pull();
    const iv = setInterval(() => { if (Date.now() - lastAt > 5000) pull(); }, 3000);   // only when Realtime is quiet
    return () => { off(); clearInterval(iv); };
  }

  // ------------------------------------------------------------------ tabs
  let tab = "talk";
  function go(name) {
    tab = name;
    document.querySelectorAll(".view").forEach((v) => { v.hidden = v.dataset.view !== name; });
    document.querySelectorAll(".tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === name));
    if (name === "builds") renderGallery();
    placeLens();
  }
  // the glass lens (like Jarvis): sits behind the current tab; a long press lifts it and it follows the finger,
  // letting go on a tab opens that tab. A short tap still just opens the tab.
  const tabsEl = $("tabs"), lens = el("span", "lens");
  tabsEl.prepend(lens);
  function placeLens(x) {
    const btns = [...tabsEl.querySelectorAll("button[data-tab]")], r = tabsEl.getBoundingClientRect();
    const cur = btns.find((b) => b.dataset.tab === tab) || btns[0];
    if (!cur || !r.width) return;
    const w = cur.offsetWidth;
    const left = x == null ? cur.offsetLeft : Math.max(5, Math.min(r.width - w - 5, x - r.left - w / 2));
    lens.style.width = w + "px"; lens.style.transform = `translateX(${left}px)`;
  }
  let pressT = 0, dragging = false, suppressClick = false;
  tabsEl.addEventListener("pointerdown", (e) => {
    const x = e.clientX;
    pressT = setTimeout(() => { dragging = true; lens.classList.add("lift"); placeLens(x); try { navigator.vibrate && navigator.vibrate(10); } catch (er) {} }, 380);
  });
  tabsEl.addEventListener("pointermove", (e) => { if (dragging) placeLens(e.clientX); });
  const endPress = (e) => {
    clearTimeout(pressT);
    if (!dragging) return;
    dragging = false; lens.classList.remove("lift"); suppressClick = true;
    const b = [...tabsEl.querySelectorAll("button[data-tab]")].find((x) => { const r = x.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right; });
    if (b) go(b.dataset.tab); else placeLens();
  };
  ["pointerup", "pointercancel"].forEach((ev) => tabsEl.addEventListener(ev, endPress));
  tabsEl.addEventListener("contextmenu", (e) => e.preventDefault());
  tabsEl.addEventListener("click", (e) => {
    if (suppressClick) { suppressClick = false; return; }
    const b = e.target.closest("button[data-tab]"); if (b) go(b.dataset.tab);
  });
  new ResizeObserver(() => placeLens()).observe(tabsEl);

  // ------------------------------------------------------------------ Talk
  let live = null, state = "idle", caps = [];
  function paintState() {
    const map = { idle: "sIdle", connecting: "sConnecting", listening: "sListening", thinking: "sThinking", speaking: "sSpeaking", error: "sError" };
    $("stateLabel").textContent = t(map[state] || "sIdle");
    $("stateLabel").classList.toggle("live", state !== "idle" && state !== "error");
    $("micBtn").classList.toggle("live", !!live);
    window.Orb && window.Orb.set(state === "connecting" ? "thinking" : state === "error" ? "idle" : state);
  }
  // the screen stays on while a live session runs (a sleeping iPhone would cut the conversation mid-demo)
  let wakeLock = null;
  async function keepAwake(on) {
    try {
      if (on && !wakeLock && navigator.wakeLock) { wakeLock = await navigator.wakeLock.request("screen"); wakeLock.addEventListener("release", () => { wakeLock = null; }); }
      if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
    } catch (e) { wakeLock = null; }
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden && live) keepAwake(true); });
  function setState(s) { state = s; paintState(); keepAwake(!!live && s !== "idle" && s !== "error"); }
  function caption(who, text, final) {
    const last = caps[caps.length - 1];
    if (last && last.who === who && !last.final) { last.text = text; last.final = final; }
    else caps.push({ who, text, final });
    caps = caps.slice(-6);
    const box = $("captions"); box.replaceChildren();
    caps.forEach((c) => { const d = el("div", "cap " + c.who, c.text); d.dir = "auto"; box.append(d); });
    box.scrollTop = box.scrollHeight;
  }
  const recent = () => caps.filter((c) => c.final).slice(-8).map((c) => (c.who === "u" ? "User: " : "Atlas: ") + c.text);
  function renderQuick() {
    const box = $("quick"); if (!box) return; box.replaceChildren();
    ["q1", "qTr", "q2", "q3", "q4", "q5"].forEach((k) => {
      const b = el("button", "chip", t(k)); b.type = "button";
      b.onclick = () => (k === "q1" ? (go("builds"), $("buildInput").focus()) : k === "qTr" ? startLive("translate") : ask(t(k)));
      box.append(b);
    });
  }
  const settingsRow = () => rows.atlas_settings || {};
  function voiceLang() { const l = settingsRow().lang || "auto"; return l === "auto" ? ui : l; }
  let liveMode = "talk", classic = false, classicBusy = false;
  $("micBtn").addEventListener("click", () => {
    if (live) { live.stop(); live = null; setState("idle"); return; }
    if (classic) { classicTurn(); return; }
    startLive("talk");
  });
  async function startLive(mode) {
    if (live) { live.stop(); live = null; }
    liveMode = mode;
    live = new window.Live({
      api, mode, lang: voiceLang(), voice: settingsRow().voice || "Charon", model: settingsRow().live_model || "", recent,
      audioSession: store.get("atlas-audiosession", "auto"),
      onState: (s) => { if (live || s === "idle") setState(s); if (live && mode === "translate" && s === "listening") $("stateLabel").textContent = t("sTranslating"); },
      onCaption: caption,
      onLevel: (mic, out) => { if (mic != null) { window.Orb && window.Orb.mic(mic); $("micBtn").querySelector(".mic-ring").style.transform = `scale(${1 + Math.min(0.35, mic * 4)})`; } if (out != null) window.Orb && window.Orb.out(out); },
      onTool: runTool,
      onError: (e) => { console.warn("live", e); live = null; useClassic(); },
    });
    try {
      await live.start();
      if (camStream && live) live.setVision($("camVideo"));
    } catch (e) {
      console.warn(e);
      try { live && live.stop(); } catch (er) {}
      live = null; setState("idle");
      if (/Permission|NotAllowed|denied/i.test(String(e && (e.name + e.message)))) toast(t("micDenied"), 4000);
      else if (mode === "talk") { useClassic(); classicTurn(); }
      else toast(t("liveFail"), 4000);
    }
  }
  // Classic voice (PLAN 7.4): when Gemini Live is down or over quota, the mic still works: one utterance is recorded
  // until a short silence, Whisper (op stt) writes it down, one cloud turn answers, and the browser voice reads it.
  function useClassic() {
    if (!classic) { classic = true; toast(t("classicOn"), 3500); setTimeout(() => { classic = false; }, 180000); }   // try Live again later
    setState("idle");
  }
  async function classicTurn() {
    if (classicBusy) return;
    classicBusy = true;
    let stream = null, ctx = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      const an = ctx.createAnalyser(); an.fftSize = 1024; ctx.createMediaStreamSource(stream).connect(an);
      const mime = window.MediaRecorder && MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "audio/mp4";
      const rec = new MediaRecorder(stream, { mimeType: mime }), chunks = [];
      rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
      rec.start(250);
      setState("listening"); $("micBtn").classList.add("live");
      const buf = new Float32Array(an.fftSize), t0 = Date.now();
      let spoke = false, quietAt = 0;
      await new Promise((done) => {
        const iv = setInterval(() => {
          an.getFloatTimeDomainData(buf);
          let s = 0; for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i];
          const rms = Math.sqrt(s / buf.length); window.Orb && window.Orb.mic(rms);
          if (rms > 0.02) { spoke = true; quietAt = 0; } else if (spoke && !quietAt) quietAt = Date.now();
          if ((spoke && quietAt && Date.now() - quietAt > 900) || Date.now() - t0 > 15000 || (!spoke && Date.now() - t0 > 6000)) { clearInterval(iv); done(); }
        }, 60);
      });
      await new Promise((r) => { rec.onstop = r; rec.stop(); });
      $("micBtn").classList.remove("live");
      if (!spoke || !chunks.length) { toast(t("micEmpty")); setState("idle"); return; }
      setState("thinking");
      const blob = new Blob(chunks, { type: mime });
      const b64 = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(String(fr.result).split(",")[1] || ""); fr.readAsDataURL(blob); });
      const s = await api({ op: "stt", audio: b64, mime, lang: settingsRow().lang === "en" || settingsRow().lang === "he" ? settingsRow().lang : "" });
      if (!s.text) { toast(t("micEmpty")); setState("idle"); return; }
      await ask(s.text);
    } catch (e) {
      console.warn("classic", e);
      toast(/Permission|NotAllowed|denied/i.test(String(e && (e.name + e.message))) ? t("micDenied") : String(e.message || e), 4000);
      setState("idle");
    } finally {
      try { stream && stream.getTracks().forEach((x) => x.stop()); } catch (e) {}
      try { ctx && ctx.close(); } catch (e) {}
      $("micBtn").classList.remove("live");
      classicBusy = false;
    }
  }
  $("kbBtn").addEventListener("click", () => { $("typebar").hidden = !$("typebar").hidden; $("kbBtn").classList.toggle("on", !$("typebar").hidden); if (!$("typebar").hidden) $("typeInput").focus(); });
  $("typebar").addEventListener("submit", (e) => { e.preventDefault(); const v = $("typeInput").value.trim(); if (!v) return; $("typeInput").value = ""; ask(v); });

  /** A typed question: into the live session when one is open, else one cloud turn spoken by the browser voice. */
  async function ask(text) {
    if (C3PO.test(text)) { openWardrobe(true); return; }
    if (live && live.sendText(text)) return;
    caption("u", text, true);
    setState("thinking");
    try {
      const r = await api({ op: "turn", text, mode: "app", tz: Intl.DateTimeFormat().resolvedOptions().timeZone, lang: voiceLang() });
      caption("a", r.say || "…", true);
      (r.do || []).forEach(doAct);
      if (r.build && r.build !== "none") watchBuild(r.build, false);   // opening comes as a "watch" act (setting) or after "yes"
      speak(r.say, r.lang);
    } catch (e) { caption("a", String(e.message || e), true); setState("idle"); }
  }
  function speak(text, lang) {
    if (!text || !window.speechSynthesis) { setState("idle"); return; }
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text); u.lang = lang === "he" || /[֐-׿]/.test(text) ? "he-IL" : "en-GB"; u.rate = 1.05;
      u.onstart = () => setState("speaking"); u.onend = u.onerror = () => { if (!live) setState("idle"); };
      speechSynthesis.speak(u);
    } catch (e) { setState("idle"); }
  }

  // ---- tools a live session calls (the phone-side ones show a button: iOS only opens apps from a tap)
  function chip(label, href, cls) {
    const a = el(href ? "a" : "button", "chip " + (cls || ""), label);
    if (href) { a.href = href; if (/^https?:/.test(href)) { a.target = "_blank"; a.rel = "noopener"; } } else a.type = "button";
    const box = $("toolChips"); box.prepend(a);
    while (box.children.length > 4) box.lastChild.remove();
    return a;
  }
  const APPS = { whatsapp: "whatsapp://", spotify: "spotify://", youtube: "youtube://", waze: "waze://", instagram: "instagram://", maps: "maps://", telegram: "tg://", settings: "app-prefs:", camera: "camera://", netflix: "nflx://", wolt: "wolt://", gmail: "googlegmail://", chatgpt: "chatgpt://", aim: "https://harelzion.github.io/aim/", "וואטסאפ": "whatsapp://", "ספוטיפיי": "spotify://", "יוטיוב": "youtube://", "וייז": "waze://", "אינסטגרם": "instagram://" };
  async function runTool(name, args) {
    const cloud = { web_search: 1, weather: 1, news: 1, remember: 1, forget: 1, list_sites: 1, pc_status: 1, ask_claude: 1, open_site: 1, build_site: 1, edit_site: 1 };
    if (cloud[name]) {
      const busy = name === "web_search" || name === "build_site" ? chip((name === "web_search" ? "🔎 " : "✨ ") + (args.query || args.request || "").slice(0, 40)) : null;
      if (busy) busy.prepend(el("i", "spinner"));
      try {
        const r = await api({ op: "tool", name, args, lang: voiceLang(), lat: geo.lat, lon: geo.lon });
        if (busy) busy.remove();
        if (r.build) watchBuild(r.build, !!r.autoOpen);   // "ask": the model asks, and open_build opens it on a yes
        if (r.open) chip(t("tapToOpen") + (args.name || ""), r.open, "go");
        if (name === "remember" || name === "forget") loadRows();
        return { result: r.result || "done" };
      } catch (e) { if (busy) busy.remove(); return { error: String(e.message || e).slice(0, 120) }; }
    }
    switch (name) {
      case "open_app": {
        const k = String(args.name || "").toLowerCase().replace(/^the\s+|\s+app$/g, "");
        if (!APPS[k]) return { result: "That app is not on the list." };
        chip(t("tapToOpen") + args.name, APPS[k], "go");
        return { result: "A button to open it is on the screen; the user taps it." };
      }
      case "play_music":
        chip("🎵 " + args.query, "spotify:search:" + encodeURIComponent(args.query || ""), "go");
        return { result: "A Spotify button is on the screen." };
      case "navigate":
        chip("🧭 " + args.destination, "maps://?daddr=" + encodeURIComponent(args.destination || ""), "go");
        return { result: "A directions button is on the screen." };
      case "call":
        chip("📞 " + t("call") + args.who, "shortcuts://run-shortcut?name=" + encodeURIComponent("Atlas Do") + "&input=text&text=" + encodeURIComponent(JSON.stringify([{ a: "call", who: String(args.who || "") }])), "go");
        return { result: "A call button is on the screen; the user taps it to call." };
      case "whatsapp":
        chip("💬 " + t("wa") + (args.who ? " · " + args.who : ""), "whatsapp://send?text=" + encodeURIComponent(args.text || ""), "go");
        return { result: "The WhatsApp draft is one tap away on the screen." };
      case "set_timer":
        startTimer(Number(args.seconds) || 60, args.label || "");
        return { result: "The timer is running on screen." };
      case "open_wardrobe":
        openWardrobe(true);
        return { result: "The wardrobe of skins is open on the screen." };
      case "open_build": {
        const id = (rows.atlas_active || {}).id;
        if (!id) return { result: "No build is running." };
        openTheater(id);
        return { result: "The code view is open on the screen." };
      }
      case "end_conversation":
        return { result: "Goodbye.", end: true };
    }
    return { error: "unknown tool" };
  }
  function doAct(a) {
    if (!a) return;
    if (a.a === "watch" && a.id) { openTheater(a.id); return; }
    if (a.a === "wardrobe") { openWardrobe(true); return; }
    if (a.a === "open" && a.url) chip(t("tapToOpen") + (a.url.split(/[/:?]/)[0] || ""), a.url, "go");
    else if (a.a === "timer") startTimer(+a.s || 60, a.label && a.label !== "none" ? a.label : "");
    else if (["alarm", "reminder", "event", "note", "torch", "dnd", "volume", "brightness", "media", "call", "sms"].includes(a.a)) {
      chip("⚡ " + a.a, "shortcuts://run-shortcut?name=" + encodeURIComponent("Atlas Do") + "&input=text&text=" + encodeURIComponent(JSON.stringify([a])), "go");
    }
  }
  // ---- an on-screen timer (the cloud also hands timers to Siri; here the app keeps time itself)
  function startTimer(secs, label) {
    const end = Date.now() + secs * 1000;
    const c = chip("", null, "timer");
    const paint = () => {
      const left = Math.max(0, Math.round((end - Date.now()) / 1000));
      c.textContent = `⏱ ${label ? label + " · " : ""}`;
      const b = el("b", null, `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`); c.append(b);
      if (left <= 0) {
        clearInterval(iv); c.classList.add("go"); c.textContent = "⏰ " + t("timerDone");
        beep(); try { navigator.vibrate && navigator.vibrate([300, 150, 300, 150, 300]); } catch (e) {}
        try { if (Notification.permission === "granted") navigator.serviceWorker.ready.then((r) => r.showNotification("Atlas", { body: t("timerDone"), tag: "atlas-timer" })); } catch (e) {}
      }
    };
    const iv = setInterval(paint, 500); paint();
    c.onclick = () => { clearInterval(iv); c.remove(); };
  }
  function beep() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.35, 0.7].forEach((d) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(0.0001, ctx.currentTime + d); g.gain.exponentialRampToValueAtTime(0.4, ctx.currentTime + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + d + 0.25); o.connect(g); g.connect(ctx.destination); o.start(ctx.currentTime + d); o.stop(ctx.currentTime + d + 0.3); });
      setTimeout(() => ctx.close(), 1500);
    } catch (e) {}
  }
  // ---- location for the weather (asked once, only when the user allows it)
  const geo = {};
  function askGeo() { try { navigator.geolocation.getCurrentPosition((p) => { geo.lat = p.coords.latitude; geo.lon = p.coords.longitude; }, () => {}, { maximumAge: 600000, timeout: 8000 }); } catch (e) {} }

  // ---- Vision: the camera feeds the live session one frame a second
  let camStream = null, facing = "environment";
  async function camOn() {
    try {
      camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 } }, audio: false });
      const v = $("camVideo"); v.srcObject = camStream; await v.play().catch(() => {});
      $("camCard").hidden = false; $("camBtn").classList.add("on");
      if (live) live.setVision(v);
    } catch (e) { toast(t("camDenied")); camOff(); }
  }
  function camOff() {
    try { camStream && camStream.getTracks().forEach((x) => x.stop()); } catch (e) {}
    camStream = null; $("camCard").hidden = true; $("camBtn").classList.remove("on");
    if (live) live.setVision(null);
  }
  $("camBtn").addEventListener("click", () => (camStream ? camOff() : camOn()));
  $("camFlip").addEventListener("click", () => { facing = facing === "environment" ? "user" : "environment"; camOff(); camOn(); });
  setInterval(() => { const v = $("camVideo"); if (camStream && v.paused) v.play().catch(() => {}); }, 1000);   // iOS pauses video when the mic starts

  // ------------------------------------------------------------------ builds
  function renderIdeas() {
    const box = $("ideas"); if (!box) return; box.replaceChildren();
    ["idea1", "idea2", "idea3", "idea4"].forEach((k) => { const b = el("button", "chip", t(k)); b.type = "button"; b.onclick = () => { $("buildInput").value = t(k); $("buildInput").focus(); }; box.append(b); });
  }
  $("buildForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const prompt = $("buildInput").value.trim();
    if (!prompt) { $("buildInput").focus(); return; }
    $("buildGo").disabled = true;
    try {
      const r = await api({ op: "build", prompt });
      $("buildInput").value = "";
      if (r.pc) toast(t("toClaude"), 4000); else watchBuild(r.id, true);
    } catch (err) { toast(String(err.message || err)); }
    $("buildGo").disabled = false;
  });
  function watchBuild(id, openNow) {
    rows.atlas_active = { id, state: "queued", started: Date.now() };
    paintPill(); paintPending();
    if (openNow) openTheater(id);
  }
  function openTheater(id) {
    store.set("atlas-autoopened", id);
    window.Theater.open(id, {
      feed, t, toast,
      onState: (s) => { if (s.state === "revealed" || s.state === "live") loadRows(); paintPill(); },
      onEdit: (site) => openSheet(site, true),
      onMinimize: paintPill, onClose: paintPill,
    });
  }
  function paintPill() {
    const a = rows.atlas_active || {}, pill = $("buildPill");
    const fresh = a.started && Date.now() - a.started < 10 * 60000;
    const running = fresh && !["live", "error"].includes(a.state);
    // Settings "open the code by itself": a build started elsewhere (Siri, another device) opens as soon as the app
    // is in front, once per build. Siri itself cannot open the home-screen app.
    if (running && settingsRow().build_open === "auto" && !document.hidden && $("theater").hidden && !window.Theater.open_ && store.get("atlas-autoopened", "") !== a.id) {
      store.set("atlas-autoopened", a.id);
      openTheater(a.id);
      return;
    }
    const justDone = a.state === "live" && a.started && Date.now() - a.started < 5 * 60000;
    const theaterUp = !$("theater").hidden;
    pill.hidden = theaterUp || !(running || justDone);
    document.body.classList.toggle("pill-on", !pill.hidden);   // the Talk screen's controls move up above the pill
    pill.classList.toggle("done", !running);
    $("buildPillText").textContent = running ? `${t("building")} ${a.title || "…"} · ${t("tapWatch")}` : `${t("built")}${a.title || ""}`;
    pill.onclick = () => {
      if (window.Theater.id === a.id) window.Theater.show(); else if (running) openTheater(a.id); else if (a.url) openSheet({ slug: a.slug, title: a.title, url: a.url });
      pill.hidden = true;
    };
  }
  setInterval(paintPill, 15000);

  function ago(ms) {
    const m = Math.round(ms / 60000), h = Math.round(ms / 3600000), d = Math.round(ms / 86400000);
    return m < 2 ? t("justNow") : m < 60 ? t("minAgo").replace("%d", m) : h < 24 ? t("hoursAgo").replace("%d", h) : d === 1 ? t("yesterday") : t("daysAgo").replace("%d", d);
  }
  function allSites() {
    const own = (rows.atlas_sites && rows.atlas_sites.list) || [];
    const jv = ((rows.jarvis_projects && rows.jarvis_projects.sites) || []).filter((j) => !own.some((s) => s.slug === j.slug))
      .map((j) => ({ slug: j.slug, title: j.title || j.slug, url: j.url || `https://harelzion.github.io/aim/sites/${j.slug}/`, updated: (j.when || 0) * 1000, builder: "jarvis" }));
    return [...own, ...jv];
  }
  let thumbIO = null;
  function renderGallery() {
    const box = $("gallery"); if (!box || tab !== "builds" && box.childElementCount) return;
    const list = allSites();
    $("siteCount").textContent = list.length ? `${list.length} ${t("sites")}` : "";
    const key = ui + JSON.stringify(list.map((s) => [s.url, s.updated, s.version, s.title]));
    if (key === box._key && box.childElementCount) return;   // same sites: keep the loaded previews instead of reloading them
    box._key = key;
    box.replaceChildren();
    if (!list.length) { box.append(el("div", "empty", t("noSites"))); return; }
    if (thumbIO) thumbIO.disconnect();
    thumbIO = new IntersectionObserver((ents) => ents.forEach((en) => {
      if (!en.isIntersecting) return;
      const th = en.target; thumbIO.unobserve(th);
      const f = document.createElement("iframe"); f.tabIndex = -1; f.setAttribute("aria-hidden", "true"); f.setAttribute("scrolling", "no"); f.src = th.dataset.src;
      fetch(th.dataset.src + "?live=" + Date.now(), { cache: "no-store" }).then((r) => { if (r.status === 404) { f.remove(); setTimeout(() => thumbIO && thumbIO.observe(th), 8000); } }).catch(() => {});
      f.onload = () => { setTimeout(() => { f.classList.add("ready"); const g = th.querySelector(".glyph"); if (g) g.remove(); }, 400); };
      th.prepend(f);
    }), { rootMargin: "200px" });
    list.forEach((s, i) => {
      const card = el("button", "site"); card.type = "button"; card.dataset.slug = s.slug || "";
      const th = el("div", "thumb"); th.dataset.src = s.url;
      const p = s.palette || [];
      if (p.length >= 4) th.style.setProperty("--g", `linear-gradient(140deg, ${p[0]}, ${p[3]} 70%, ${p[4] || p[1]})`);
      const glyph = el("div", "glyph", (s.title || "?").trim().slice(0, 1).toUpperCase());
      const logo = document.createElement("img"); logo.alt = ""; logo.src = s.url + "logo.svg";   // the site's own logo
      logo.onload = () => { glyph.textContent = ""; glyph.append(logo); };
      th.append(glyph);
      const badges = el("div", "badges");
      if (Date.now() - (s.updated || 0) < 86400000) badges.append(el("span", "badge new", t("newBadge")));
      if (s.version > 1) badges.append(el("span", "badge", "v" + s.version));
      if (s.builder === "jarvis") badges.append(el("span", "badge", t("jarvis")));
      const meta = el("div", "meta"); const b = el("b", null, s.title); b.dir = "auto"; meta.append(b, el("small", null, ago(Date.now() - (s.updated || s.created || 0))));
      card.append(badges, th, meta);
      card.onclick = () => openSheet(s);
      box.append(card);
      if (i < 24) thumbIO.observe(th);
    });
    scaleThumbs();
    paintPending();
  }
  /* The site being built or published: a card of its own at the top of the gallery (an edit: the site's own card) with
     a live "building" effect, until GitHub Pages really serves this build (its atlas-build meta). */
  const served = new Set();
  let servedPoll = 0;
  function paintPending() {
    const box = $("gallery"); if (!box) return;
    const a = rows.atlas_active || {};
    const fresh = a.id && a.started && Date.now() - a.started < 15 * 60000;
    const on = fresh && a.state !== "error" && !served.has(a.id);
    box.querySelectorAll(".site.pending").forEach((c) => { if (!on || c.dataset.build !== a.id) { c.classList.remove("pending"); c.querySelector(".pend-fx")?.remove(); if (c.classList.contains("pend-new")) c.remove(); } });
    if (!on) return;
    const label = { queued: t("pQueued"), brief: t("pBrief"), code: t("pCode"), check: t("pCheck"), publish: t("pPublish"), live: t("pLive") }[a.state] || t("pCode");
    let card = a.base ? [...box.querySelectorAll(".site")].find((c) => c.dataset.slug === a.base) : box.querySelector(".site.pend-new");
    if (!card) {
      if (a.base) return;
      card = el("button", "site pend-new"); card.type = "button";
      const th = el("div", "thumb"); const meta = el("div", "meta");
      meta.append(el("b"), el("small"));
      card.append(th, meta);
      card.onclick = () => { if (window.Theater.id === a.id) window.Theater.show(); else openTheater(a.id); };
      box.prepend(card);
    }
    card.classList.add("pending"); card.dataset.build = a.id;
    if (card.classList.contains("pend-new")) { const b = card.querySelector(".meta b"); b.textContent = a.title || "…"; b.dir = "auto"; card.querySelector(".meta small").textContent = label; }
    let fx = card.querySelector(".pend-fx");
    if (!fx) {
      fx = el("div", "pend-fx");
      const lines = el("div", "pend-code");
      for (let i = 0; i < 14; i++) { const l = el("i"); l.style.setProperty("--w", 30 + ((i * 37) % 60) + "%"); l.style.setProperty("--d", (i * 0.12).toFixed(2) + "s"); lines.append(l); }
      fx.append(el("div", "pend-ring"), lines, el("div", "pend-scan"), el("div", "pend-orb"), el("span", "pend-label"));
      card.querySelector(".thumb").append(fx);
    }
    fx.querySelector(".pend-label").textContent = label;
    fx.dataset.state = a.state;
    if (a.state === "live" && a.url && !servedPoll) {
      const id = a.id, url = a.url;
      servedPoll = setInterval(async () => {
        try {
          const html = await (await fetch(url + "?served=" + Date.now(), { cache: "no-store" })).text();
          if (html.includes(id)) { clearInterval(servedPoll); servedPoll = 0; served.add(id); const g = $("gallery"); if (g) g._key = ""; renderGallery(); }
        } catch (e) {}
        if (Date.now() - a.started > 15 * 60000) { clearInterval(servedPoll); servedPoll = 0; }
      }, 4000);
    }
  }
  function scaleThumbs() { const c = document.querySelector(".site .thumb"); if (c) $("gallery").style.setProperty("--s", (c.clientWidth / 390).toFixed(3)); }
  new ResizeObserver(scaleThumbs).observe($("gallery"));

  // ---- the site sheet
  let sheetSite = null;
  function openSheet(s, focusEdit) {
    sheetSite = s;
    $("shTitle").textContent = s.title; $("shTitle").dir = "auto";
    $("shMeta").textContent = [s.version > 1 ? "v" + s.version : "", s.updated ? ago(Date.now() - s.updated) : "", s.prompt || ""].filter(Boolean).join(" · ");
    $("shOpen").href = s.url;
    whenLive(s.url, $("shFrame"));
    requestAnimationFrame(() => window.fitPhone($("shFrame")));
    $("sheet").hidden = false;
    if (focusEdit) setTimeout(() => $("shEdit").focus(), 300);
  }
  function closeSheet() { $("sheet").hidden = true; liveTry++; $("shFrame").removeAttribute("src"); }
  /* A new site is public at once, but GitHub Pages needs about a minute to serve it; until then it answers 404.
     Show "going live" instead of GitHub's 404 page, and load the site the moment it is served. */
  let liveTry = 0;
  async function whenLive(url, frame) {
    const my = ++liveTry, t0 = Date.now();
    frame.removeAttribute("src"); frame.removeAttribute("srcdoc");
    while (my === liveTry) {
      let ok = false;
      try { ok = (await fetch(url + "?live=" + Date.now(), { cache: "no-store" })).ok; } catch (e) { ok = true; }   // offline etc.: just try to show it
      if (my !== liveTry) return;
      if (ok || Date.now() - t0 > 240000) { frame.removeAttribute("srcdoc"); frame.src = url; return; }
      frame.srcdoc = `<body style="margin:0;height:100vh;display:grid;place-items:center;font:600 22px system-ui;color:#8A90A2;background:#0B0E14;text-align:center;padding:40px;box-sizing:border-box">${t("goingLive")}</body>`;
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
  $("shClose").onclick = closeSheet;
  $("sheet").addEventListener("click", (e) => { if (e.target === $("sheet")) closeSheet(); });
  $("shShare").onclick = async () => { const s = sheetSite; try { if (navigator.share) await navigator.share({ title: s.title, url: s.url }); else { await navigator.clipboard.writeText(s.url); toast(t("copied")); } } catch (e) {} };
  $("shReplay").onclick = () => { const s = sheetSite; closeSheet(); window.Theater.replay({ ...s, t, toast, onEdit: (x) => openSheet(x, true) }); };
  // a photo from the phone for the site: shrunk to 1600 px JPEG here, stored next to the page by the build
  let shPhoto = "";
  const photoBtn = $("shPhotoBtn");
  function clearPhoto() { shPhoto = ""; photoBtn.classList.remove("has"); const i = photoBtn.querySelector("img"); if (i) i.remove(); $("shPhoto").value = ""; }
  $("shPhoto").addEventListener("change", async () => {
    const f = $("shPhoto").files[0]; if (!f) return;
    try {
      const bmp = await createImageBitmap(f);
      const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
      const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
      shPhoto = c.toDataURL("image/jpeg", 0.85);
      const img = document.createElement("img"); img.src = shPhoto; img.alt = "";
      photoBtn.classList.add("has"); photoBtn.append(img);
      if (!$("shEdit").value.trim()) $("shEdit").value = t("photoDefault");
      $("shEdit").focus();
    } catch (err) { toast(String(err.message || err)); clearPhoto(); }
  });
  $("shEditForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const instruction = $("shEdit").value.trim(); if (!instruction || !sheetSite) return;
    try {
      const r = await api({ op: "build", base: sheetSite.slug, instruction, prompt: instruction, ...(shPhoto ? { image: shPhoto } : {}) });
      $("shEdit").value = ""; clearPhoto(); closeSheet(); watchBuild(r.id, true);
    } catch (err) { toast(String(err.message || err)); }
  });

  // ------------------------------------------------------------------ memory
  async function saveRow(id, data) {
    rows[id] = data;
    const { error } = await sb.from("control").upsert({ id, data, updated_at: new Date().toISOString() });
    if (error) toast(error.message);
  }
  function memRow() { const m = rows.atlas_mem || {}; return { facts: (m.facts || []).map((f) => (typeof f === "string" ? f : f.t)).filter(Boolean), places: m.places || {}, prefs: m.prefs || {} }; }
  function renderMemory() {
    const facts = $("facts"); if (!facts) return;
    const m = memRow();
    facts.replaceChildren();
    if (!m.facts.length) facts.append(el("li", "muted", t("noFacts")));
    m.facts.slice().reverse().forEach((f) => {
      const li = el("li"); const s = el("span", null, f); s.dir = "auto";
      const x = el("button", "icon-btn small"); x.type = "button"; x.setAttribute("aria-label", t("deleteFact"));
      x.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
      x.onclick = () => { const mm = memRow(); mm.facts = mm.facts.filter((y) => y !== f); saveRow("atlas_mem", mm).then(renderMemory); };
      li.append(s, x); facts.append(li);
    });
    const pl = $("places"); pl.replaceChildren();
    const keys = Object.keys(m.places);
    if (!keys.length) pl.append(el("li", "muted", t("noPlaces")));
    keys.forEach((k) => { const p = m.places[k]; const li = el("li"); const a = el("a", null, k + (p.street ? " · " + p.street : "")); a.href = `https://maps.apple.com/?ll=${p.lat},${p.lon}&q=${encodeURIComponent(k)}`; a.target = "_blank"; a.style.color = "inherit"; li.append(a); pl.append(li); });
    const h = rows.atlas_hist || {}, hl = $("hist"); hl.replaceChildren();
    const msgs = Date.now() - (h.at || 0) < 20 * 60000 ? h.msgs || [] : [];
    if (!msgs.length) hl.append(el("li", "muted", t("noHist")));
    msgs.forEach((x) => { const li = el("li", x.r === "u" ? "u" : "a", x.t); li.dir = "auto"; hl.append(li); });
  }
  $("addFact").onclick = () => { const v = (window.prompt(t("addFactQ")) || "").trim(); if (!v) return; const m = memRow(); m.facts = [...m.facts.filter((f) => f.toLowerCase() !== v.toLowerCase()), v].slice(-60); saveRow("atlas_mem", m).then(renderMemory); };
  $("clearHist").onclick = () => saveRow("atlas_hist", { at: 0, msgs: [] }).then(renderMemory);

  // ------------------------------------------------------------------ settings
  const VOICES = [["Charon", "deep", "עמוק"], ["Puck", "bright", "שמח"], ["Kore", "firm", "יציב"], ["Fenrir", "warm", "חם"], ["Aoede", "breezy", "קליל"], ["Orus", "calm", "רגוע"], ["Leda", "youthful", "צעיר"], ["Zephyr", "light", "אוורירי"]];
  function seg(box, options, value, onPick) {
    box.replaceChildren();
    options.forEach(([v, label]) => { const b = el("button", null, label); b.type = "button"; b.dataset.v = v; b.setAttribute("aria-pressed", String(v === value)); b.onclick = () => { if (box._dragged) { box._dragged = false; return; } pick(v); }; box.append(b); });
    const pick = (v) => {   // show the choice at once, then save
      box.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.v === String(v))));
      if (box._place) box._place();
      setTimeout(() => onPick(v), 0);
    };
    glassLens(box, pick);
  }
  /* the glass lens on a segmented control: it sits on the chosen option; a long press lifts it, and it follows the
     finger; letting go on an option picks it (the same gesture as the tab bar) */
  function glassLens(box, onPick) {
    const lens = el("span", "lens"); box.prepend(lens);
    const place = (x) => {
      const btns = [...box.querySelectorAll("button")], cur = btns.find((b) => b.getAttribute("aria-pressed") === "true");
      if (!cur || !cur.offsetWidth) { lens.style.width = "0"; box.classList.remove("placed"); return; }
      const br = box.getBoundingClientRect();
      const left = x == null ? cur.offsetLeft : Math.max(0, Math.min(br.width - cur.offsetWidth, x - br.left - cur.offsetWidth / 2));
      Object.assign(lens.style, { width: cur.offsetWidth + "px", height: cur.offsetHeight + "px", transform: `translate(${left}px, ${cur.offsetTop}px)` });
      box.classList.add("placed");
    };
    box._place = () => place();
    const ro = new ResizeObserver(() => { if (box.offsetWidth) place(); });
    ro.observe(box); box.querySelectorAll("button").forEach((b) => ro.observe(b));   // buttons change size when the font loads
    if (document.fonts) document.fonts.ready.then(() => place());   // placed as soon as the screen is shown (hidden screens have no size)
    requestAnimationFrame(() => place());
    let t = 0, drag = false;
    box.onpointerdown = (e) => { const x = e.clientX; t = setTimeout(() => { drag = true; lens.classList.add("lift"); place(x); try { navigator.vibrate && navigator.vibrate(8); } catch (er) {} }, 380); };
    box.onpointermove = (e) => { if (drag) { e.preventDefault(); place(e.clientX); } };
    box.onpointerup = box.onpointercancel = (e) => {
      clearTimeout(t);
      if (!drag) return;
      drag = false; lens.classList.remove("lift"); box._dragged = true;
      const b = [...box.querySelectorAll("button")].find((x) => { const r = x.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right; });
      if (b) onPick(b.dataset.v); else place();
    };
    box.oncontextmenu = (e) => e.preventDefault();
  }
  // ---- notifications: Atlas's own push subscription (row atlas_push), so a tap opens Atlas itself, e.g. the live code
  // of a build Siri started (Siri cannot open the home-screen app)
  const VAPID_PUBLIC = "BImaI1EXl0q-k2JRbtlqptYy2GSHneQS96ToM6qqa5R5j86K6-d19a8rR5yq8TemH_TFRab2er8X0GnICgWhHVc";
  async function pushSubscribe(ask) {
    const btn = $("pushBtn");
    try {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !window.Notification) { if (ask) toast(t("notifyNo"), 4000); return; }
      if (Notification.permission !== "granted") { if (!ask) return; if (await Notification.requestPermission() !== "granted") return; }
      const reg = await navigator.serviceWorker.ready;
      const key = Uint8Array.from(atob((VAPID_PUBLIC + "=".repeat((4 - VAPID_PUBLIC.length % 4) % 4)).replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
      const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      const j = sub.toJSON();
      const { data } = await sb.from("control").select("data").eq("id", "atlas_push").maybeSingle();
      const subs = ((data && data.subs) || []).filter((s) => s.endpoint !== j.endpoint);
      await sb.from("control").upsert({ id: "atlas_push", data: { subs: [...subs, { ...j, ua: navigator.userAgent.slice(0, 80), at: Date.now() }].slice(-6) }, updated_at: new Date().toISOString() });
      if (btn) { btn.textContent = t("notifyDone"); btn.disabled = true; }
    } catch (e) { if (ask) toast(String(e.message || e), 4000); }
  }
  $("pushBtn").onclick = () => pushSubscribe(true);
  function setCloud(patch) { saveRow("atlas_settings", { ...settingsRow(), ...patch }); }   // the control already shows the choice
  let sampleCtx = null;
  async function playSample(voice) {
    try {
      const text = voiceLang() === "he" ? "היי, אני Atlas. מה נבנה היום?" : "Hi, I'm Atlas. What shall we build today?";
      const r = await api({ op: "tts", text, voice });
      if (!r.audio) return;
      sampleCtx = sampleCtx || new (window.AudioContext || window.webkitAudioContext)();
      const bin = atob(r.audio), n = bin.length >> 1, buf = sampleCtx.createBuffer(1, n, +((r.mime || "").match(/rate=(\d+)/) || [0, 24000])[1]);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < n; i++) { let v = (bin.charCodeAt(2 * i + 1) << 8) | bin.charCodeAt(2 * i); if (v >= 32768) v -= 65536; ch[i] = v / 32768; }
      const src = sampleCtx.createBufferSource(); src.buffer = buf; src.connect(sampleCtx.destination); src.start();
    } catch (e) { toast(String(e.message || e)); }
  }
  function renderSettings() {
    renderWardrobe();
    const vbox = $("voices"); if (!vbox) return;
    const s = settingsRow();
    vbox.replaceChildren();
    VOICES.forEach(([v, d, dh]) => {
      const b = el("button"); b.type = "button"; b.setAttribute("aria-pressed", String((s.voice || "Charon") === v));
      b.append(el("span", null, v), el("small", null, ui === "he" ? dh : d));
      b.onclick = () => { vbox.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); if (sampleCtx) sampleCtx.resume(); setCloud({ voice: v }); playSample(v); };
      vbox.append(b);
    });
    seg($("segLang"), [["auto", t("auto")], ["he", "עברית"], ["en", "English"]], s.lang || "auto", (v) => setCloud({ lang: v }));
    seg($("segModel"), [["", t("auto")], ["gemini-3.8-live", "3.8"], ["gemini-3.1-flash-live-preview", t("fast")]], s.live_model || "", (v) => setCloud({ live_model: v }));
    // iPhone: with the mic open, some iOS versions play voice from the earpiece; the other audio-session mode fixes it
    seg($("segAudio"), [["auto", t("audioA")], ["default", t("audioB")]], store.get("atlas-audiosession", "auto"), (v) => { store.set("atlas-audiosession", v); renderSettings(); });
    seg($("segBuilder"), [["fast", t("bFast")], ["smart", t("bSmart")], ["claude", t("bClaude")]], s.builder || "fast", (v) => setCloud({ builder: v }));
    seg($("segTime"), [["30", "30" + t("sec")], ["60", "60" + t("sec")], ["125", t("min2")], ["0", t("noLimit")], ["-1", t("huge")]], String(s.build_time == null ? 125 : s.build_time), (v) => setCloud({ build_time: Number(v) }));
    seg($("segOpen"), [["ask", t("oAsk")], ["auto", t("oAuto")]], s.build_open || "ask", (v) => setCloud({ build_open: v }));
    seg($("segTheme"), [["auto", t("auto")], ["dark", t("dark")], ["light", t("light")]], store.get("atlas-theme", "auto"), (v) => { store.set("atlas-theme", v); applyTheme(); renderSettings(); });
    seg($("segUi"), [["he", "עברית"], ["en", "English"]], ui, (v) => { ui = v; store.set("atlas-ui", v); applyLang(); });
    renderSiri(); renderAbout();
  }
  function renderSiri() {
    const log = ((rows.atlas_debug || {}).log || []).filter((x) => x.via === "device");
    const last = log[log.length - 1];
    if ($("siriInfo")) $("siriInfo").textContent = last ? t("siriLast") + ago(Date.now() - Date.parse(last.at)) + (last.text ? ` — "${last.text}"` : "") : t("siriNever");
  }
  function renderPc() {
    const st = rows.status || {}, w = rows.watcher || {}, s = rows.settings || {};
    const fresh = (iso, ms) => iso && Date.now() - Date.parse(iso) < ms;
    const on = s.mode !== "off" && (fresh(w.at, 90000) || fresh(st.updatedAt, 120000));
    if ($("pcPill")) $("pcPill").hidden = !on;
    if ($("pcInfo")) $("pcInfo").textContent = on ? t("pcOn") + (st.state === "working" ? t("pcWork") + (st.activity || "") : t("pcIdle")) : t("pcOff");
  }
  let health = null;
  async function renderAbout() {
    if (!$("aboutInfo")) return;
    $("aboutInfo").textContent = t("version") + APP_VERSION + " · " + FN + (health ? " · " + t("health") + (health.ok ? t("healthy") + " (" + health.version + ")" : t("down")) : "");
  }
  async function checkHealth() { try { health = await (await fetch(API + "?health=1")).json(); } catch (e) { health = { ok: false }; } renderAbout(); }
  $("signOut").onclick = async () => { await sb.auth.signOut(); location.reload(); };
  let installEvt = null;
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installEvt = e; $("installBtn").hidden = false; });
  $("installBtn").onclick = async () => { if (!installEvt) return; installEvt.prompt(); installEvt = null; $("installBtn").hidden = true; };

  // ------------------------------------------------------------------ boot
  function renderAll() { syncSkin(); renderGallery(); renderMemory(); renderSettings(); renderPc(); paintPill(); }
  function net() { $("netPill").hidden = navigator.onLine; }
  window.addEventListener("online", () => { net(); loadRows(); }); window.addEventListener("offline", net);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && started) { loadRows(); paintPill(); } });
  async function boot() {
    applyLang();
    await loadRows();
    subscribe();
    pushSubscribe(false);   // refresh this device's subscription when notifications are already allowed
    checkHealth(); net(); askGeo();
    const q = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.slice(1));
    const bid = q.get("build") || h.get("build");
    if (bid) openTheater(bid);
    const shared = [q.get("title"), q.get("text"), q.get("url")].filter(Boolean).join(" ");
    if (shared) { go("builds"); $("buildInput").value = shared; }
    if (q.get("tab")) go(q.get("tab"));
    if (q.get("wardrobe")) openWardrobe(true);
    if (q.get("src") || shared || bid || q.get("wardrobe")) history.replaceState(null, "", location.pathname);
  }
  applyLang();
  sb.auth.getSession().then(({ data }) => show(!!(data && data.session)));
  if ("serviceWorker" in navigator && !/localhost|127\.0\.0\.1/.test(location.hostname)) navigator.serviceWorker.register("sw.js").catch(() => {});
  window.AtlasApp = { api, rows, go, openTheater };
})();
