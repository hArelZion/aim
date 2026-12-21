import { Client, handle_file } from "./vendor/browser.js";

const IMG_SPACE = "black-forest-labs/FLUX.1-schnell";
const VID_SPACES = [
  { id: "zerogpu-aoti/wan2-2-fp8da-aoti-faster", kind: "wan22" },
  { id: "multimodalart/wan2-1-fast", kind: "wan21" },
];
const SIZES = { wide: [832, 480], tall: [480, 832], square: [640, 640] };
const NEG = "static, blurry, low quality, watermark, text, deformed, ugly, extra fingers";

const $ = (id) => document.getElementById(id);
const S = { mode: "idea", len: 3.5, shape: "wide", file: null, busy: false, lastBlob: null };

/* ---------- UI wiring ---------- */
document.querySelectorAll(".seg button").forEach((b) => b.onclick = () => {
  document.querySelectorAll(".seg button").forEach((x) => x.classList.toggle("on", x === b));
  S.mode = b.dataset.mode;
  $("pick").hidden = S.mode !== "photo";
  $("prompt").placeholder = S.mode === "photo"
    ? "איך התמונה זזה? למשל: האנשים מחייכים ומנופפים, הרוח מזיזה את השיער"
    : "מה רואים בסרטון? למשל: חתול כתום הולך על חוף ים בשקיעה";
  $("shape").parentElement.hidden = S.mode === "photo";
});
for (const [box, key] of [["len", "len"], ["shape", "shape"]]) {
  $(box).querySelectorAll("button").forEach((b) => b.onclick = () => {
    $(box).querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
    S[key] = key === "len" ? parseFloat(b.dataset.v) : b.dataset.v;
  });
}
$("file").onchange = () => {
  const f = $("file").files[0];
  if (!f) return;
  S.file = f;
  $("preview").src = URL.createObjectURL(f);
  $("preview").hidden = false;
  $("pick").classList.add("has");
};
$("go").onclick = run;
$("again").onclick = () => { $("result").hidden = true; scrollTo({ top: 0, behavior: "smooth" }); };
$("share").onclick = async () => {
  if (!S.lastBlob) return;
  const file = new File([S.lastBlob], "aim-video.mp4", { type: "video/mp4" });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file] }); } catch (e) { /* cancelled */ }
  } else { $("dl").click(); }
};

/* ---------- helpers ---------- */
// optional free Hugging Face key (kept only on this phone) = more free videos a day
const opts = () => { const t = localStorage.getItem("aimv-hf"); return t ? { token: t } : {}; };
$("keyBtn").onclick = () => {
  const cur = localStorage.getItem("aimv-hf") || "";
  const t = prompt("מפתח Hugging Face (חינמי, נותן יותר סרטונים ביום).\nמשאירים ריק כדי למחוק.", cur);
  if (t === null) return;
  if (t.trim()) localStorage.setItem("aimv-hf", t.trim()); else localStorage.removeItem("aimv-hf");
  keyLabel();
};
function keyLabel() { $("keyBtn").textContent = localStorage.getItem("aimv-hf") ? "מפתח מחובר ✓" : "יותר סרטונים ביום"; }
keyLabel();
async function toEnglish(text) {
  if (!/[֐-׿؀-ۿ]/.test(text)) return text;
  try {
    const r = await fetch("https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=en&dt=t&q=" + encodeURIComponent(text));
    const j = await r.json();
    return j[0].map((p) => p[0]).join("") || text;
  } catch (e) { return text; }
}

// shrink a photo so its long side is at most 832px (what the model works at)
async function shrink(file) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, 832 / Math.max(img.width, img.height));
  const w = Math.round(img.width * k / 16) * 16, h = Math.round(img.height * k / 16) * 16;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  c.getContext("2d").drawImage(img, 0, 0, w, h);
  return { blob: await new Promise((r) => c.toBlob(r, "image/jpeg", 0.92)), w, h };
}

let timer = null;
function progress(from, to, secs) {
  clearInterval(timer);
  const t0 = Date.now();
  timer = setInterval(() => {
    const p = Math.min(0.95, (Date.now() - t0) / 1000 / secs);
    $("barFill").style.width = (from + (to - from) * p) * 100 + "%";
  }, 400);
}
function step(id, state) {
  $(id).classList.remove("on", "ok");
  if (state) $(id).classList.add(state);
}
function friendly(e) {
  const m = String((e && (e.message || e.title)) || e || "");
  if (/quota|exceeded|runs limit|ZeroGPU|GPU task/i.test(m)) {
    return localStorage.getItem("aimv-hf")
      ? "נגמרה המכסה החינמית של המפתח להיום. היא מתחדשת מחר."
      : "נגמרה המכסה החינמית בלי חשבון (רק כמה סרטונים ביום). אפשר לנסות מחר, לעבור רשת (וויי-פיי ↔ סלולרי), או לחבר מפתח חינמי של Hugging Face בכפתור למעלה.";
  }
  if (/queue|full|busy|timeout/i.test(m)) return "השרת החינמי עמוס כרגע. נסה שוב בעוד דקה.";
  return "משהו לא הצליח: " + (m.slice(0, 160) || "שגיאה לא ידועה") + ". נסה שוב.";
}
/* ---------- main flow ---------- */
async function run() {
  if (S.busy) return;
  const raw = $("prompt").value.trim();
  $("err").hidden = true;
  if (S.mode === "photo" && !S.file) return showErr("בחר קודם תמונה.");
  if (S.mode === "idea" && !raw) return showErr("כתוב מה רוצים לראות בסרטון.");

  S.busy = true; $("go").disabled = true;
  $("result").hidden = true; $("work").hidden = false; $("midImg").hidden = true;
  $("barFill").style.width = "0%";
  $("hint").textContent = "זה לוקח בדרך כלל פחות מדקה";
  $("work").scrollIntoView({ behavior: "smooth", block: "center" });

  try {
    const prompt = raw ? await toEnglish(raw) : "make this image come alive, cinematic motion, smooth animation";
    let imgBlob, w, h;

    if (S.mode === "idea") {
      $("stImg").hidden = false; step("stImg", "on"); step("stVid", "");
      [w, h] = SIZES[S.shape];
      progress(0, 0.25, 12);
      const f = await Client.connect(IMG_SPACE, opts());
      const data = (await f.predict("/infer", {
        prompt: prompt + ", cinematic, highly detailed", seed: 0, randomize_seed: true,
        width: w, height: h, num_inference_steps: 4,
      })).data;
      imgBlob = await (await fetch(data[0].url)).blob();
      $("midImg").src = URL.createObjectURL(imgBlob); $("midImg").hidden = false;
      step("stImg", "ok");
    } else {
      $("stImg").hidden = true;
      const s = await shrink(S.file);
      imgBlob = s.blob; w = s.w; h = s.h;
    }

    step("stVid", "on");
    const base = S.mode === "idea" ? 0.25 : 0;
    progress(base, 1, 45 + S.len * 4);
    const vidUrl = await makeVideo(imgBlob, prompt, w, h);
    const blob = await (await fetch(vidUrl)).blob();
    clearInterval(timer); $("barFill").style.width = "100%";
    step("stVid", "ok");
    show(blob);
    await saveToGallery(blob);
    renderGallery();
  } catch (e) {
    console.error(e);
    showErr(friendly(e));
  } finally {
    clearInterval(timer);
    S.busy = false; $("go").disabled = false;
    $("work").hidden = true;
  }
}

async function makeVideo(imgBlob, prompt, w, h) {
  let lastErr;
  for (const sp of VID_SPACES) {
    try {
      const c = await Client.connect(sp.id, opts());
      let data;
      if (sp.kind === "wan22") {
        data = (await c.predict("/generate_video", {
          input_image: handle_file(imgBlob), prompt, steps: 6, negative_prompt: NEG,
          duration_seconds: S.len, guidance_scale: 1, guidance_scale_2: 1, seed: 42, randomize_seed: true,
        })).data;
      } else {
        data = (await c.predict("/generate_video", {
          input_image: handle_file(imgBlob), prompt, height: Math.min(h, 896), width: Math.min(w, 896),
          negative_prompt: NEG, duration_seconds: Math.min(S.len, 3.4), guidance_scale: 1, steps: 4, seed: 42, randomize_seed: true,
        })).data;
      }
      const v = data[0];
      const url = v && (v.url || (v.video && v.video.url));
      if (url) return url;
      lastErr = new Error("no video");
    } catch (e) {
      lastErr = e;
      // quota is per network for every free space, so trying the next one will not help
      if (/quota|exceeded|runs limit/i.test(String(e && e.message))) break;
    }
  }
  throw lastErr;
}

function show(blob) {
  S.lastBlob = blob;
  const url = URL.createObjectURL(blob);
  $("vid").src = url; $("dl").href = url;
  $("result").hidden = false;
  $("result").scrollIntoView({ behavior: "smooth", block: "center" });
}
function showErr(t) { $("err").textContent = t; $("err").hidden = false; }

/* ---------- gallery (kept on the phone, IndexedDB) ---------- */
function db() {
  return new Promise((res, rej) => {
    const r = indexedDB.open("aim-video", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("v", { keyPath: "t" });
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
async function saveToGallery(blob) {
  try {
    const d = await db();
    const tx = d.transaction("v", "readwrite"), st = tx.objectStore("v");
    st.put({ t: Date.now(), blob });
    const keys = await new Promise((r) => { const q = st.getAllKeys(); q.onsuccess = () => r(q.result); });
    keys.sort((a, b) => a - b).slice(0, Math.max(0, keys.length - 24)).forEach((k) => st.delete(k));
  } catch (e) { /* gallery is optional */ }
}
async function renderGallery() {
  try {
    const d = await db();
    const all = await new Promise((r) => { const q = d.transaction("v").objectStore("v").getAll(); q.onsuccess = () => r(q.result); });
    if (!all.length) return;
    $("galWrap").hidden = false;
    const g = $("gal"); g.innerHTML = "";
    all.sort((a, b) => b.t - a.t).forEach((it) => {
      const v = document.createElement("video");
      v.src = URL.createObjectURL(it.blob) + "#t=0.5"; v.muted = true; v.playsInline = true; v.preload = "metadata";
      v.onclick = () => show(it.blob);
      g.appendChild(v);
    });
  } catch (e) { /* ignore */ }
}
renderGallery();

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
