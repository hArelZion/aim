import { Client, handle_file } from "./vendor/browser.js";

const IMG_SPACE = "black-forest-labs/FLUX.1-schnell";
// all free Hugging Face spaces share ONE daily GPU quota per network, so images come from
// Pollinations first (no GPU quota) and the quota is kept for the video step
const VID_SPACES = [
  { id: "zerogpu-aoti/wan2-2-fp8da-aoti-faster", kind: "wan22" },
  { id: "multimodalart/wan2-1-fast", kind: "wan21" },
  { id: "Lightricks/ltx-video-distilled", kind: "ltx" },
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
  const webm = S.lastBlob.type.includes("webm");
  const file = new File([S.lastBlob], webm ? "aim-video.webm" : "aim-video.mp4", { type: webm ? "video/webm" : "video/mp4" });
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
      imgBlob = await makeImage(prompt, w, h);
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
    let blob, lite = false;
    try {
      const vidUrl = await makeVideo(imgBlob, prompt, w, h);
      blob = await (await fetch(vidUrl)).blob();
    } catch (e) {
      // every free AI video server is used up or down: make a moving photo on the phone instead
      console.warn("AI video failed, local fallback", e);
      $("hint").textContent = "השרתים החינמיים מלאים, יוצר תמונה חיה בטלפון…";
      blob = await livingPhoto(imgBlob);
      lite = true;
    }
    clearInterval(timer); $("barFill").style.width = "100%";
    step("stVid", "ok");
    show(blob);
    $("liteNote").hidden = !lite;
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
      } else if (sp.kind === "ltx") {
        const r32 = (v) => Math.max(256, Math.round(v / 32) * 32);
        const k = Math.min(1, 704 / Math.max(w, h));
        data = (await c.predict("/image_to_video", {
          prompt, negative_prompt: "worst quality, inconsistent motion, blurry, jittery, distorted",
          input_image_filepath: handle_file(imgBlob), input_video_filepath: null,
          height_ui: r32(h * k), width_ui: r32(w * k), mode: "image-to-video", duration_ui: Math.min(S.len, 5),
          ui_frames_to_use: 9, seed_ui: 42, randomize_seed: true, ui_guidance_scale: 1, improve_texture_flag: true,
        })).data;
      } else {
        data = (await c.predict("/generate_video", {
          input_image: handle_file(imgBlob), prompt, height: Math.min(h, 896), width: Math.min(w, 896),
          negative_prompt: NEG, duration_seconds: Math.min(S.len, 3.4), guidance_scale: 1, steps: 4, seed: 42, randomize_seed: true,
        })).data;
      }
      const v = data && data[0];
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

/* ---------- images: several free sources, one after another ---------- */
function withTimeout(p, ms) {
  return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);
}
// Pollinations puts a small logo at the bottom: ask for a taller picture and cut that strip off
async function pollinations(prompt, w, h, model) {
  const extra = 48;
  const u = "https://image.pollinations.ai/prompt/" + encodeURIComponent(prompt) +
    "?width=" + w + "&height=" + (h + extra) + "&nologo=true&seed=" + Math.floor(Math.random() * 1e9) + (model ? "&model=" + model : "");
  let r = await fetch(u);
  if (r.status === 402 || r.status === 429) {
    // free plan = 1 picture every 45 seconds per network, with no daily cap: wait and try again
    let wait = 45;
    try { const j = await r.json(); const m = /Retry after (\d+)/i.exec(j.error && j.error.message || ""); if (m) wait = +m[1] + 2; } catch (e) {}
    for (let left = wait; left > 0; left--) {
      $("hint").textContent = "שרת התמונות החינמי מבקש לחכות · עוד " + left + " שנ׳";
      await new Promise((ok) => setTimeout(ok, 1000));
    }
    $("hint").textContent = "יוצר תמונה…";
    r = await fetch(u);
  }
  if (!r.ok || !(r.headers.get("content-type") || "").startsWith("image/")) throw new Error("pollinations " + r.status);
  const bmp = await createImageBitmap(await r.blob());
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  c.getContext("2d").drawImage(bmp, 0, 0, bmp.width, bmp.height * h / (h + extra), 0, 0, w, h);
  return await new Promise((res) => c.toBlob(res, "image/jpeg", 0.93));
}
async function hfFlux(prompt, w, h) {
  const f = await Client.connect(IMG_SPACE, opts());
  const data = (await f.predict("/infer", { prompt, seed: 0, randomize_seed: true, width: w, height: h, num_inference_steps: 4 })).data;
  return await (await fetch(data[0].url)).blob();
}
async function makeImage(prompt, w, h) {
  const p = prompt + ", cinematic, highly detailed";
  const tries = [
    () => pollinations(p, w, h, "flux"),
    () => hfFlux(p, w, h),
    () => pollinations(p, w, h, ""),
  ];
  let last;
  for (const t of tries) {
    try { return await withTimeout(t(), 150000); } catch (e) { last = e; console.warn("image source failed", e); }
  }
  throw last;
}

/* ---------- last resort that never runs out: a moving photo made on the phone ---------- */
async function livingPhoto(imgBlob) {
  const bmp = await createImageBitmap(imgBlob);
  const W = bmp.width - (bmp.width % 2), H = bmp.height - (bmp.height % 2);
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const cx = c.getContext("2d");
  const types = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm"];
  const mime = types.find((t) => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || "";
  const stream = c.captureStream(30);
  const rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 4e6 } : {});
  const chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise((r) => rec.onstop = r);
  const secs = Math.max(3, S.len + 1), dir = Math.random() < 0.5 ? 1 : -1;
  const draw = (t) => {
    const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; // smooth ease
    const z = 1.04 + 0.16 * e;
    const dw = W * z, dh = H * z;
    const x = (W - dw) / 2 + dir * (W * 0.05) * (e - 0.5), y = (H - dh) / 2 - H * 0.03 * e;
    cx.drawImage(bmp, x, y, dw, dh);
  };
  draw(0);
  rec.start(250);
  const t0 = performance.now();
  await new Promise((res) => {
    const tick = () => {
      const t = Math.min(1, (performance.now() - t0) / 1000 / secs);
      draw(t);
      if (t < 1) requestAnimationFrame(tick); else res();
    };
    requestAnimationFrame(tick);
  });
  rec.stop();
  await done;
  return new Blob(chunks, { type: (mime || "video/webm").split(";")[0] });
}

function show(blob) {
  S.lastBlob = blob;
  const url = URL.createObjectURL(blob);
  $("vid").src = url; $("dl").href = url;
  $("dl").download = blob.type.includes("webm") ? "aim-video.webm" : "aim-video.mp4";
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
