/* AIM · all our apps — a card per app, each with its own living background; tap a card for its folder of links. */
"use strict";
const B = "https://harelzion.github.io/aim/";
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------------- the apps ---------------- */
const HOME_STEPS = [
  "פותחים את הקישור ב-Safari (באייפון) או ב-Chrome (באנדרואיד).",
  "לוחצים על כפתור השיתוף ↑ ואז על <b>הוסף למסך הבית</b>.",
  "מעכשיו האפליקציה נפתחת מהאייקון, במסך מלא, כמו אפליקציה רגילה.",
];
const SECTIONS = [
  { title: "האפליקציה הראשית", apps: ["aim"] },
  { title: "אפליקציות", apps: ["atlas", "run", "calc", "write", "video", "palango", "jarvis", "links"] },
  { title: "במחשב", apps: ["line", "jarvispc", "gaming", "server"] },
];
const APPS = {
  aim: {
    name: "AIM", tag: "הצ'אט שלך", art: "glyphs", big: true,
    desc: "AIM הוא הצ'אט הפרטי שלך עם Claude, מכל מקום. כותבים או מדברים מהטלפון, ו-Claude עובד בשבילך במחשב ובשרת הבית: בונה, מתקן ומפרסם. אפשר לשלוח תמונות וסרטונים, לראות כל צעד שהוא עושה ולענות לו על שאלות בזמן אמת.",
    about: "הצ'אט עם Claude מהטלפון: שיחות, תמונות, מצב קולי ומעקב אחרי כל מה שאני עושה במחשב ובמק.",
    main: B,
    links: [
      { k: "main", label: "הגרסה הראשית", url: B },
      { k: "stage", label: "גרסת בדיקה (staging)", url: B + "staging/", note: "כאן עולים קודם כל הדברים החדשים." },
    ],
    stepsTitle: "התקנה במסך הבית", steps: HOME_STEPS,
  },
  atlas: {
    name: "Atlas", tag: "סירי חכם יותר", art: "voice",
    desc: "Atlas מחליף את סירי בעוזר חכם בהרבה. מדברים איתו בעברית או באנגלית, והוא עונה, זוכר ובונה אתרים ומשחקים שלמים, ואפשר לראות את הקוד נכתב בזמן אמת. מפעילים אותו עם ״היי סירי, Atlas״.",
    about: "סירי חדש, בעברית ובאנגלית: מדבר איתך, עונה על שאלות ובונה אתרים ומשחקים בזמן שאתה מסתכל.",
    main: B + "atlas-staging/",
    links: [
      { k: "main", label: "האפליקציה של Atlas", url: B + "atlas-staging/", note: "זו הגרסה שסירי שלך משתמש בה." },
      { k: "siri", label: "התקנת Atlas לסירי", url: B + "atlas-staging/get.html", note: "ארבעה צעדים, פחות משתי דקות. מתקין את הקיצור של סירי." },
      { k: "main", label: "צפייה בבנייה בזמן אמת", url: B + "atlas-staging/watch.html" },
      { k: "main", label: "כל האתרים ש-Atlas בנה", url: B + "sites/" },
    ],
    stepsTitle: "איך מפעילים", steps: [
      "פותחים את <b>התקנת Atlas לסירי</b> באייפון, ב-Safari.",
      "עוברים על ארבעת הצעדים בדף: התחברות, הורדת הקיצור, הוספה לקיצורים.",
      "אומרים <b>״היי סירי, Atlas״</b> ומדברים.",
    ],
  },
  run: {
    name: "AIM Run", tag: "כתיבה והרצה של קוד", art: "rain",
    desc: "AIM Run היא סביבת קוד מלאה בטלפון. מדביקים או כותבים קוד, והיא מזהה לבד אם זה HTML, JavaScript או Python ומריצה אותו מיד. ה-AI של AIM מסביר, מתקן ומוסיף קוד בדיוק בשורה הנכונה, וכל הפרויקטים נשמרים גם בלי אינטרנט.",
    about: "כותבים, מדביקים ומריצים קוד בטלפון. HTML, JavaScript ו-Python, עם ה-AI של AIM שעוזר ומוסיף קוד במקום הנכון.",
    main: B + "aim-run/",
    links: [
      { k: "main", label: "הגרסה הראשית", url: B + "aim-run/" },
      { k: "stage", label: "גרסת בדיקה (staging)", url: B + "staging/aim-run/" },
    ],
    stepsTitle: "התקנה במסך הבית", steps: HOME_STEPS,
  },
  calc: {
    name: "AIM Calc", tag: "מחשבון מדעי", art: "math",
    desc: "AIM Calc הוא מחשבון מדעי מלא עם תוצאות מדויקות, שעובד גם בלי אינטרנט. יש בו AI מובנה: כותבים או אומרים תרגיל, והוא פותר ומסביר צעד אחרי צעד.",
    about: "מחשבון מדעי עם תוצאות מדויקות, שעובד גם בלי אינטרנט, ועם AI מובנה שפותר ומסביר.",
    main: B + "calc/",
    links: [
      { k: "main", label: "הגרסה הראשית", url: B + "calc/" },
      { k: "stage", label: "גרסת בדיקה (staging)", url: B + "staging/calc/" },
    ],
    stepsTitle: "התקנה במסך הבית", steps: HOME_STEPS,
  },
  write: {
    name: "AIM Write", tag: "כתיבה על כל דף", art: "paper", badge: "בבדיקה",
    desc: "AIM Write מאפשר לכתוב על כל תמונה או PDF: נוגעים במקום, מקלידים, ומזיזים או מגדילים את הטקסט. אפשר לשפר את איכות התמונה עם AI ישירות בטלפון, ולשלוח את התוצאה לוואטסאפ או לטלגרם.",
    about: "פותחים תמונה או PDF, נוגעים איפה שרוצים וכותבים. מזיזים, מגדילים ושולחים לוואטסאפ.",
    main: B + "staging/aim-write/",
    links: [
      { k: "stage", label: "גרסת בדיקה (staging)", url: B + "staging/aim-write/", note: "עוד לא פורסמה לגרסה הראשית. אומרים לי ״פרסם״ כשמוכן." },
    ],
    stepsTitle: "התקנה במסך הבית", steps: HOME_STEPS,
  },
  video: {
    name: "AIM Video", tag: "סרטונים בחינם", art: "stars", badge: "בבדיקה",
    desc: "AIM Video יוצר סרטונים קצרים בחינם. כותבים רעיון בעברית, או בוחרים תמונה מהטלפון, ותוך פחות מדקה מקבלים סרטון של עד 5 שניות. הסרטונים נשמרים בטלפון ואפשר לשתף אותם. התמונות לא נגמרות אף פעם. לסרטוני AI יש כמה ביום בחינם, וכשהם נגמרים האפליקציה יוצרת תמונה חיה, כך שתמיד יוצא סרטון.",
    about: "כותבים רעיון או בוחרים תמונה, ומקבלים סרטון קצר בחינם תוך פחות מדקה.",
    main: B + "staging/aim-video/",
    links: [
      { k: "stage", label: "גרסת בדיקה (staging)", url: B + "staging/aim-video/", note: "עוד לא פורסמה לגרסה הראשית. אומרים לי ״פרסם״ כשמוכן." },
    ],
    stepsTitle: "התקנה במסך הבית", steps: HOME_STEPS,
  },
  palango: {
    name: "Palango", tag: "לומדים שפות", art: "sky",
    desc: "Palango מלמד שפות בשיעורים קצרים: יפנית, קוריאנית, רוסית, אנגלית ועוד. יש בו מסלול שיעורים, מילים, משחקים, שיחות עם מורה AI וקול שמקריא כל מילה. ענן לבן מלווה אותך: הוא שמח כשאתה לומד, עצוב כשאתה נעלם, ויש לו מד אהבה.",
    about: "שיעורי שפות קצרים עם ענן שמח כשאתה לומד: יפנית, קוריאנית, רוסית ועוד.",
    main: "https://aim-server.tailb5f2e1.ts.net:8443/",
    links: [
      { k: "main", label: "הגרסה הראשית", url: "https://aim-server.tailb5f2e1.ts.net:8443/", note: "רץ על שרת הבית (המק)." },
      { k: "stage", label: "גרסת בדיקה (staging)", url: "https://aim-server.tailb5f2e1.ts.net:10000/", note: "כאן עולים קודם הדברים החדשים. יש לה חשבונות משלה, נפרדים מהגרסה הראשית." },
    ],
    stepsTitle: "התקנה במסך הבית", steps: HOME_STEPS,
  },
  jarvis: {
    name: "Jarvis", tag: "העוזר שבונה", art: "hud",
    desc: "Jarvis הוא עוזר אישי שבונה דברים. מדברים איתו מהטלפון או מסירי, והוא בונה אתרים, שולט במחשב ומראה לך את מה שהוא יצר.",
    about: "Jarvis בכיס: מדברים, והוא בונה אתרים, שולט במחשב ומראה את מה שהוא בנה.",
    main: B + "jarvis/",
    links: [
      { k: "main", label: "האפליקציה של Jarvis", url: B + "jarvis/" },
      { k: "siri", label: "Jarvis בסירי: דף ההתקנה", url: B + "jarvis/siri.html" },
      { k: "siri", label: "קיצור: Jarvis Setup", url: B + "jarvis/shortcuts/Jarvis%20Setup.shortcut", note: "מתקינים ראשון. מחבר את הקיצורים לחשבון שלך." },
      { k: "siri", label: "קיצור: Jarvis", url: B + "jarvis/shortcuts/Jarvis.shortcut", note: "״היי סירי, Jarvis״: שואלים ומדברים." },
      { k: "siri", label: "קיצור: Jarvis Do", url: B + "jarvis/shortcuts/Jarvis%20Do.shortcut", note: "נותנים ל-Jarvis משימה לבצע." },
    ],
    stepsTitle: "התקנה לסירי", steps: [
      "פותחים את <b>דף ההתקנה</b> באייפון, ב-Safari.",
      "מורידים קודם את <b>Jarvis Setup</b> ומריצים אותו פעם אחת.",
      "מורידים את <b>Jarvis</b> ואת <b>Jarvis Do</b> ואומרים ״היי סירי, Jarvis״.",
    ],
  },
  links: {
    name: "AIM Links", tag: "כל הקישורים במקום אחד", art: "net",
    desc: "האתר הזה. כל האפליקציות שלנו בדף אחד: לחיצה על הקישור פותחת את האפליקציה, ולחיצה על הכרטיס מראה את כל הקישורים, ההתקנות לסירי וההסברים. הוא מתעדכן בכל פעם שמשהו משתנה באחת האפליקציות.",
    about: "כל האפליקציות שלנו בדף אחד, עם הקישורים, ההתקנות וההסברים של כל אחת.",
    main: B + "links/",
    links: [{ k: "main", label: "AIM Links", url: B + "links/" }],
    stepsTitle: "התקנה במסך הבית", steps: HOME_STEPS,
  },
  line: {
    name: "קו הטלפון", tag: "Claude במחשב ↔ AIM בטלפון", art: "signal", pc: true,
    desc: "קו הטלפון מחבר בין AIM בטלפון ל-Claude שעובד במחשב ובשרת הבית. כותבים הודעה בטלפון, Claude מתעורר, עושה את העבודה ומדווח לך בחזרה, גם כשאתה רחוק מהבית.",
    about: "מה שמחבר בין AIM בטלפון ל-Claude במחשב. כותבים בטלפון, ו-Claude עובד במחשב ומדווח לך בחזרה.",
    links: [{ k: "main", label: "פותחים את AIM בטלפון", url: B }],
    stepsTitle: "איך מתחברים", steps: [
      "<b>במק (שרת הבית):</b> הקו תמיד פתוח. פשוט כותבים ב-AIM.",
      "<b>במחשב (Windows):</b> פותחים את Claude Code ומקלידים <code>/phone</code>.",
      "כדי לנתק במחשב: <code>/phone-off</code>. כדי לעבור לשיחה חדשה: <code>/phone-new</code>.",
    ],
  },
  jarvispc: {
    name: "Jarvis במחשב", tag: "עוזר קולי ל-Windows", art: "hud2", pc: true,
    desc: "גרסת המחשב של Jarvis. אומרים ״Hey Jarvis״ או לוחצים Ctrl+Alt+J, והוא פותח אתרים ותוכנות, מחפש ברשת וביוטיוב, ובונה פרויקטים על המסך תוך כדי שהוא מספר מה הוא עושה.",
    about: "אומרים ״Hey Jarvis״ ליד המחשב, והוא פותח אתרים ותוכנות, מחפש, ובונה דברים על המסך.",
    links: [],
    stepsTitle: "איך משתמשים", steps: [
      "מפעילים מקיצור הדרך <b>JARVIS</b> בשולחן העבודה. מכבים מ-<b>JARVIS Off</b>.",
      "אומרים <b>״Hey Jarvis״</b>, או לוחצים <span class=\"kbd\">Ctrl</span> + <span class=\"kbd\">Alt</span> + <span class=\"kbd\">J</span>.",
      "מבקשים משהו, למשל ״תפתח יוטיוב״ או ״תבנה לי אתר למסעדה״.",
    ],
  },
  gaming: {
    name: "AIM Gaming", tag: "קונסולת משחקים למחשב", art: "pad", pc: true,
    desc: "AIM Gaming הופך את המחשב לקונסולה פרטית ל-GeForce NOW. כל המשחקים שלך במסך אחד, שליטה מלאה בשלט Xbox, וקיצורים חכמים: מקליטים פעולה פעם אחת, וה-AI הופך אותה למתכון שרץ לבד.",
    about: "קונסולה פרטית ל-GeForce NOW: כל המשחקים שלך במסך אחד, שליטה בשלט Xbox, וקיצורים חכמים שמקליטים פעולות ומריצים אותן לבד.",
    links: [],
    stepsTitle: "איך משתמשים", steps: [
      "פותחים את <b>AIM Gaming</b> במחשב. המשחקים שלך מ-GeForce NOW כבר בפנים.",
      "בוחרים משחק עם העכבר או עם שלט ה-Xbox.",
      "קיצור חכם: לוחצים <b>Start</b>, עושים את הפעולה, ועוצרים עם <span class=\"kbd\">Ctrl</span> + <span class=\"kbd\">Alt</span> + <span class=\"kbd\">S</span>. ה-AI הופך את זה למתכון שאפשר להפעיל שוב.",
    ],
  },
  server: {
    name: "שרת הבית", tag: "ה-MacBook שתמיד דולק", art: "server", pc: true,
    desc: "ה-MacBook בבית הוא השרת הפרטי של AIM. הוא שומר את כל הנתונים שלך, מריץ את ה-AI של AIM Run, מגבה הכל כל לילה, ומחזיק את קו הטלפון פתוח 24 שעות ביממה.",
    about: "ה-MacBook בבית הוא השרת של AIM: ה-AI של AIM Run, הנתונים והגיבוי הלילי, וקו טלפון שתמיד פתוח.",
    links: [],
    stepsTitle: "מה כדאי לדעת", steps: [
      "הוא צריך להישאר דלוק ומחובר לחשמל ולאינטרנט.",
      "מהמחשב מתחברים אליו עם <code>ssh mac</code>.",
      "יש שומר שמפעיל מחדש את השרת אם הוא נופל, וגיבוי כל לילה.",
    ],
  },
};

/* ---------------- living backgrounds ---------------- */
function hashN(i, j, k, s) { const n = Math.sin(i * 127.1 + j * 311.7 + k * 74.7 + s) * 43758.5453; return n - Math.floor(n); }
function noise(x, y, z, s) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), fx = x - i, fy = y - j, fz = z - k;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz), L = (a, b, f) => a + (b - a) * f;
  return L(L(L(hashN(i, j, k, s), hashN(i + 1, j, k, s), u), L(hashN(i, j + 1, k, s), hashN(i + 1, j + 1, k, s), u), v),
           L(L(hashN(i, j, k + 1, s), hashN(i + 1, j, k + 1, s), u), L(hashN(i, j + 1, k + 1, s), hashN(i + 1, j + 1, k + 1, s), u), v), w) * 2 - 1;
}
const MONO = "ui-monospace, 'SF Mono', Menlo, Consolas, monospace";
const PAINTERS = {
  // AIM: the drifting field of letters from the empty chat screen
  glyphs: {
    init(s) { s.seed = Math.random() * 1000; },
    draw(cx, w, h, t, s) {
      cx.fillStyle = "#141413"; cx.fillRect(0, 0, w, h);
      const RAMP = ".·:;-~=+*xoea%#&@", CELL = 14;
      cx.font = "500 12px " + MONO; cx.textAlign = "center"; cx.textBaseline = "middle";
      const cols = Math.ceil(w / CELL), rows = Math.ceil(h / CELL);
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const dx = noise(i * .04, j * .04, t * .07, s.seed) * 6, dy = noise(i * .04 + 17, j * .04 + 31, t * .07, s.seed) * 6;
        const px = i + dx + t * .9, py = j + dy + Math.sin(t * .13) * 6;
        const f = Math.max(-1, Math.min(1, (noise(px * .08, py * .08, t * .22, s.seed) * .7 + noise(px * .19, py * .19, t * .35, s.seed) * .3) * 1.3));
        const g = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
        const v = Math.max(0, Math.min(1, f * .95 + .5 + (g - Math.floor(g) - .5) * .18));
        if (v < .22) continue;
        const k = Math.min(RAMP.length - 1, Math.floor((v - .22) / .78 * RAMP.length));
        cx.globalAlpha = .12 + .55 * v * v;
        cx.fillStyle = v > .9 ? "#d97757" : "#b9b5ab";
        cx.fillText(RAMP[k], i * CELL + CELL / 2, j * CELL + CELL / 2);
      }
      cx.globalAlpha = 1;
    },
  },
  // AIM Run: warm code falling in columns
  rain: {
    init(s, w) { s.cols = []; s.chars = "{}()[]<>;=+-*/&|!?:.#$%0123456789abcdefconstletfn=>"; },
    draw(cx, w, h, t, s) {
      const C = 16, n = Math.ceil(w / C);
      while (s.cols.length < n) s.cols.push({ y: Math.random() * h, v: 30 + Math.random() * 70, len: 6 + Math.random() * 14 | 0 });
      cx.fillStyle = "#120d0a"; cx.fillRect(0, 0, w, h);
      cx.font = "600 13px " + MONO; cx.textAlign = "center";
      const dt = s.last ? Math.min(.1, t - s.last) : 0; s.last = t;
      for (let i = 0; i < n; i++) {
        const c = s.cols[i]; c.y += c.v * dt; if (c.y - c.len * C > h) { c.y = -Math.random() * 120; c.v = 30 + Math.random() * 70; }
        for (let k = 0; k < c.len; k++) {
          const y = c.y - k * C; if (y < -C || y > h + C) continue;
          const a = k === 0 ? 1 : (1 - k / c.len) * .55;
          cx.fillStyle = k === 0 ? `rgba(255,214,170,${a})` : `rgba(217,119,87,${a})`;
          cx.fillText(s.chars[(i * 7 + k * 13 + Math.floor(t * 3 + i)) % s.chars.length], i * C + C / 2, y);
        }
      }
    },
  },
  // AIM Calc: graph paper with math drifting upward
  math: {
    init(s) { s.p = []; s.sym = "∑π√∞∫≈≠±×÷∂θλ∆%e²³"; },
    draw(cx, w, h, t, s) {
      cx.fillStyle = "#0d1512"; cx.fillRect(0, 0, w, h);
      cx.strokeStyle = "rgba(110,220,170,.07)"; cx.lineWidth = 1; cx.beginPath();
      for (let x = 0; x < w; x += 22) { cx.moveTo(x + .5, 0); cx.lineTo(x + .5, h); }
      for (let y = 0; y < h; y += 22) { cx.moveTo(0, y + .5); cx.lineTo(w, y + .5); }
      cx.stroke();
      // a slow sine curve plotted across the grid
      cx.strokeStyle = "rgba(110,230,175,.55)"; cx.lineWidth = 2; cx.beginPath();
      for (let x = 0; x <= w; x += 4) { const y = h * .55 + Math.sin(x / 38 + t * .8) * h * .16 * Math.cos(x / 170 - t * .3); x ? cx.lineTo(x, y) : cx.moveTo(x, y); }
      cx.stroke();
      while (s.p.length < Math.max(10, w / 26)) s.p.push({ x: Math.random() * w, y: h + Math.random() * h, v: 10 + Math.random() * 22, z: .6 + Math.random() * .9, c: s.sym[Math.random() * s.sym.length | 0] });
      const dt = s.last ? Math.min(.1, t - s.last) : 0; s.last = t;
      cx.textAlign = "center"; cx.textBaseline = "middle";
      for (const p of s.p) {
        p.y -= p.v * dt; if (p.y < -30) { p.y = h + 30; p.x = Math.random() * w; }
        cx.font = `500 ${Math.round(18 * p.z)}px Georgia, serif`; cx.fillStyle = `rgba(190,255,220,${.12 + .3 * (p.z - .6)})`;
        cx.fillText(p.c, p.x + Math.sin(t + p.y / 40) * 6, p.y);
      }
    },
  },
  // Palango: white clouds drifting over a blue sky, with "hello" in many languages
  sky: {
    init(s) { s.c = Array.from({ length: 7 }, (_, i) => ({ x: Math.random(), y: .1 + i * .12, r: 18 + Math.random() * 22, v: 6 + Math.random() * 10 })); s.words = ["שלום", "こんにちは", "안녕", "Привет", "Hello", "Hola", "Bonjour", "Ciao"]; },
    draw(cx, w, h, t, s) {
      const g = cx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#2f7fd6"); g.addColorStop(1, "#8cc8ff"); cx.fillStyle = g; cx.fillRect(0, 0, w, h);
      cx.textAlign = "center"; cx.textBaseline = "middle";
      s.words.forEach((word, i) => {
        const x = ((i * 137 + t * 14) % (w + 160)) - 80, y = h * (.15 + (i % 4) * .22) + Math.sin(t * .6 + i) * 6;
        cx.font = "600 15px system-ui, sans-serif"; cx.fillStyle = "rgba(255,255,255,.28)"; cx.fillText(word, x, y);
      });
      for (const c of s.c) {
        const x = ((c.x * (w + 200) + t * c.v) % (w + 200)) - 100, y = c.y * h + Math.sin(t * .5 + c.r) * 4;
        cx.fillStyle = "rgba(255,255,255,.92)"; cx.beginPath();
        cx.arc(x, y, c.r, 0, Math.PI * 2); cx.arc(x + c.r * .9, y + c.r * .2, c.r * .75, 0, Math.PI * 2); cx.arc(x - c.r * .9, y + c.r * .25, c.r * .65, 0, Math.PI * 2);
        cx.fill();
      }
    },
  },
  // Jarvis: rotating HUD rings
  hud: { init() {}, draw(cx, w, h, t) { drawHud(cx, w, h, t, "#2ec5ff", "#06121a"); } },
  hud2: { init() {}, draw(cx, w, h, t) { drawHud(cx, w, h, t, "#ffb347", "#160f05"); } },
  // ORBITA: stars rushing past
  stars: {
    init(s) { s.st = Array.from({ length: 220 }, () => ({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random() })); },
    draw(cx, w, h, t, s) {
      cx.fillStyle = "rgba(4,5,14,.55)"; cx.fillRect(0, 0, w, h);
      const dt = s.last ? Math.min(.1, t - s.last) : 0; s.last = t;
      const ox = w * .5, oy = h * .45, R = Math.max(w, h) * .6;
      for (const p of s.st) {
        const pz = p.z; p.z -= dt * .18; if (p.z <= .02) { p.x = Math.random() * 2 - 1; p.y = Math.random() * 2 - 1; p.z = 1; continue; }
        const x1 = ox + p.x / pz * R * .25, y1 = oy + p.y / pz * R * .25, x2 = ox + p.x / p.z * R * .25, y2 = oy + p.y / p.z * R * .25;
        const a = Math.min(1, (1 - p.z) * 1.4);
        cx.strokeStyle = `rgba(${200 + 55 * (1 - p.z) | 0},${215},255,${a})`; cx.lineWidth = (1 - p.z) * 2.2 + .3;
        cx.beginPath(); cx.moveTo(x1, y1); cx.lineTo(x2, y2); cx.stroke();
      }
      const g = cx.createRadialGradient(w * .78, h * .3, 0, w * .78, h * .3, h * .5);
      g.addColorStop(0, "rgba(123,92,255,.25)"); g.addColorStop(1, "rgba(123,92,255,0)"); cx.fillStyle = g; cx.fillRect(0, 0, w, h);
    },
  },
  // XO: X and O marks drifting and turning
  xo: {
    init(s) { s.m = Array.from({ length: 18 }, (_, i) => ({ x: Math.random(), y: Math.random(), r: 14 + Math.random() * 18, o: i % 2, a: Math.random() * 6, v: (Math.random() - .5) * .6 })); },
    draw(cx, w, h, t, s) {
      const g = cx.createLinearGradient(0, 0, w, h); g.addColorStop(0, "#1b0f2e"); g.addColorStop(1, "#0b1a2b"); cx.fillStyle = g; cx.fillRect(0, 0, w, h);
      cx.lineCap = "round";
      for (const m of s.m) {
        const x = ((m.x * w + t * 12 * (m.o ? 1 : -1)) % (w + 80) + w + 80) % (w + 80) - 40, y = m.y * h + Math.sin(t * .7 + m.a) * 10, rot = m.a + t * m.v;
        cx.save(); cx.translate(x, y); cx.rotate(rot); cx.lineWidth = 5;
        cx.strokeStyle = m.o ? "rgba(46,197,255,.55)" : "rgba(255,79,163,.55)"; cx.shadowColor = cx.strokeStyle; cx.shadowBlur = 14;
        cx.beginPath();
        if (m.o) cx.arc(0, 0, m.r * .8, 0, Math.PI * 2);
        else { cx.moveTo(-m.r * .7, -m.r * .7); cx.lineTo(m.r * .7, m.r * .7); cx.moveTo(m.r * .7, -m.r * .7); cx.lineTo(-m.r * .7, m.r * .7); }
        cx.stroke(); cx.restore();
      }
    },
  },
  // Atlas: calm voice waves, muted, slowly breathing
  voice: {
    init(s) { s.seed = Math.random() * 100; },
    draw(cx, w, h, t, s) {
      const g = cx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#0b0e16"); g.addColorStop(1, "#080a10"); cx.fillStyle = g; cx.fillRect(0, 0, w, h);
      const mid = h * .26, cols = ["120,150,210", "140,130,200", "110,170,190"];
      for (let k = 0; k < 3; k++) {
        const amp = h * (.07 + .05 * Math.sin(t * .5 + k * 2.1)), freq = 1.6 + k * .45, sp = .7 + k * .25;
        for (let pass = 0; pass < 2; pass++) {
          cx.beginPath();
          for (let x = 0; x <= w; x += 4) {
            const u = x / w, env = Math.sin(Math.PI * u);
            const y = mid + env * amp * (Math.sin(u * Math.PI * 2 * freq + t * sp + k) + .35 * noise(u * 3, k, t * .25, s.seed));
            x ? cx.lineTo(x, y) : cx.moveTo(x, y);
          }
          cx.strokeStyle = `rgba(${cols[k]},${pass ? .55 : .12})`; cx.lineWidth = pass ? 1.6 : 7; cx.stroke();
        }
      }
    },
  },
  // AIM Links: dots joined by slowly drifting threads
  net: {
    init(s) { s.p = Array.from({ length: 26 }, () => ({ x: Math.random(), y: Math.random(), a: Math.random() * 6, v: .15 + Math.random() * .25 })); },
    draw(cx, w, h, t, s) {
      cx.fillStyle = "#0d0f12"; cx.fillRect(0, 0, w, h);
      const pts = s.p.map((p) => ({ x: (p.x + .05 * Math.sin(t * p.v + p.a)) * w, y: (p.y + .06 * Math.cos(t * p.v * .8 + p.a)) * h }));
      cx.lineWidth = 1;
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
        const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
        if (d < 110) { cx.strokeStyle = `rgba(217,119,87,${(1 - d / 110) * .35})`; cx.beginPath(); cx.moveTo(pts[i].x, pts[i].y); cx.lineTo(pts[j].x, pts[j].y); cx.stroke(); }
      }
      cx.fillStyle = "rgba(230,225,215,.7)";
      for (const q of pts) { cx.beginPath(); cx.arc(q.x, q.y, 2.2, 0, Math.PI * 2); cx.fill(); }
    },
  },
  // the phone line: waves going out from a phone and a computer, meeting in the middle
  signal: {
    init() {},
    draw(cx, w, h, t) {
      cx.fillStyle = "#0c0f14"; cx.fillRect(0, 0, w, h);
      const a = { x: w * .2, y: h * .42 }, b = { x: w * .8, y: h * .42 };
      for (const [p, col] of [[a, "217,119,87"], [b, "138,180,255"]]) {
        for (let k = 0; k < 5; k++) {
          const r = ((t * 40 + k * 46) % 230);
          cx.strokeStyle = `rgba(${col},${(1 - r / 230) * .5})`; cx.lineWidth = 2;
          cx.beginPath(); cx.arc(p.x, p.y, r, 0, Math.PI * 2); cx.stroke();
        }
        cx.fillStyle = `rgb(${col})`; cx.beginPath(); cx.arc(p.x, p.y, 6, 0, Math.PI * 2); cx.fill();
      }
      // packets running along the line
      cx.strokeStyle = "rgba(255,255,255,.12)"; cx.lineWidth = 1; cx.setLineDash([4, 6]);
      cx.beginPath(); cx.moveTo(a.x, a.y); cx.lineTo(b.x, b.y); cx.stroke(); cx.setLineDash([]);
      for (let k = 0; k < 4; k++) {
        const f = (t * .35 + k / 4) % 1, dir = k % 2;
        const x = dir ? b.x + (a.x - b.x) * f : a.x + (b.x - a.x) * f;
        cx.fillStyle = dir ? "rgba(138,180,255,.9)" : "rgba(217,119,87,.9)";
        cx.beginPath(); cx.arc(x, a.y, 3.5, 0, Math.PI * 2); cx.fill();
      }
    },
  },
  // the home server: rows of blinking status lights
  server: {
    init(s) { s.seed = Math.random() * 100; },
    draw(cx, w, h, t, s) {
      cx.fillStyle = "#0b0d0c"; cx.fillRect(0, 0, w, h);
      const rowH = 26, rows = Math.ceil(h / rowH);
      for (let r = 0; r < rows; r++) {
        const y = r * rowH;
        cx.fillStyle = r % 2 ? "#121513" : "#0f1210"; cx.fillRect(0, y, w, rowH - 3);
        for (let i = 0; i < Math.ceil(w / 18); i++) {
          const on = Math.sin(t * (1.5 + hashN(r, i, 0, s.seed) * 5) + hashN(i, r, 1, s.seed) * 40) > .3;
          const green = hashN(r, i, 2, s.seed) > .2;
          cx.fillStyle = on ? (green ? "rgba(60,207,120,.85)" : "rgba(240,180,80,.85)") : "rgba(255,255,255,.05)";
          cx.fillRect(w - 14 - i * 18, y + 9, 8, 5);
        }
      }
    },
  },
};
function drawHud(cx, w, h, t, col, bg) {
  cx.fillStyle = bg; cx.fillRect(0, 0, w, h);
  const ox = w * .72, oy = h * .42, base = Math.min(w, h) * .2;
  cx.lineCap = "round";
  for (let k = 0; k < 6; k++) {
    const r = base + k * 18, dir = k % 2 ? 1 : -1, rot = t * (.25 + k * .07) * dir;
    cx.strokeStyle = col; cx.globalAlpha = .15 + (k % 3) * .14; cx.lineWidth = k % 3 === 0 ? 3 : 1.5;
    for (let seg = 0; seg < 3 + k % 2; seg++) {
      const s0 = rot + seg * (Math.PI * 2 / (3 + k % 2));
      cx.beginPath(); cx.arc(ox, oy, r, s0, s0 + .9 - k * .06); cx.stroke();
    }
  }
  cx.globalAlpha = .9; cx.fillStyle = col; cx.shadowColor = col; cx.shadowBlur = 24;
  cx.beginPath(); cx.arc(ox, oy, 7 + Math.sin(t * 2) * 1.5, 0, Math.PI * 2); cx.fill();
  cx.shadowBlur = 0; cx.globalAlpha = .07; cx.strokeStyle = col; cx.lineWidth = 1;
  for (let y = 0; y < h; y += 4) { cx.beginPath(); cx.moveTo(0, y + .5); cx.lineTo(w, y + .5); cx.stroke(); }
  cx.globalAlpha = 1;
}
const CSS_ART = {
  aurora: '<div class="art aurora"><i></i><i></i><i></i></div>',
  paper: '<div class="art paper"><svg viewBox="0 0 400 160" preserveAspectRatio="xMidYMid meet"><path d="M10 60 C 40 10, 60 100, 90 50 S 140 20, 160 60 S 210 90, 230 40 S 290 30, 300 70 S 360 60, 390 40"/><path d="M30 120 C 70 100, 100 140, 140 115 S 200 100, 240 125 S 300 130, 340 110"/></svg></div>',
  chess: '<div class="art chess"><b></b></div>',
  voxel: '<div class="art voxel"><b></b><s></s></div>',
  voxel2: '<div class="art voxel" style="filter:hue-rotate(-28deg) saturate(1.2) brightness(.82)"><b></b><s></s></div>',
  sites: '<div class="art sites"><b></b><b></b><b></b><b></b></div>',
  pad: '<div class="art pad"><b></b><svg viewBox="0 0 120 70" fill="none" stroke="#c9b6ff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M30 12h60c14 0 22 10 25 26 3 15-2 26-11 26-8 0-12-9-19-14H35c-7 5-11 14-19 14-9 0-14-11-11-26C8 22 16 12 30 12z"/><path d="M30 30v12M24 36h12"/><circle cx="86" cy="31" r="2.5" fill="#c9b6ff"/><circle cx="94" cy="39" r="2.5" fill="#c9b6ff"/></svg></div>',
};

/* one render loop for every canvas that is on screen */
const live = new Set();
const io = "IntersectionObserver" in window ? new IntersectionObserver((es) => { for (const e of es) e.target.__vis = e.isIntersecting; }, { rootMargin: "80px" }) : null;
function mountArt(host, kind) {
  if (CSS_ART[kind]) { host.insertAdjacentHTML("afterbegin", CSS_ART[kind]); return; }
  const P = PAINTERS[kind]; if (!P) return;
  const cv = document.createElement("canvas"); host.prepend(cv);
  const item = { cv, cx: cv.getContext("2d"), P, s: {}, w: 0, h: 0, host };
  P.init(item.s); cv.__vis = !io; if (io) io.observe(cv);
  live.add(item); sizeItem(item); P.draw(item.cx, item.w, item.h, performance.now() / 1000, item.s);
}
function sizeItem(it) {
  const r = it.host.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
  if (!r.width) return;
  it.w = r.width; it.h = r.height; it.cv.width = Math.round(r.width * dpr); it.cv.height = Math.round(r.height * dpr);
  it.cx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
let lastFrame = 0;
function loop(now) {
  requestAnimationFrame(loop);
  if (document.hidden || now - lastFrame < 33) return; lastFrame = now;
  for (const it of live) {
    if (!it.host.isConnected) { live.delete(it); if (io) io.unobserve(it.cv); continue; }
    if (!it.cv.__vis) continue;
    if (!it.w) sizeItem(it);
    it.P.draw(it.cx, it.w, it.h, now / 1000, it.s);
  }
}
if (!reduceMotion) requestAnimationFrame(loop);
addEventListener("resize", () => { for (const it of live) { sizeItem(it); it.P.draw(it.cx, it.w, it.h, performance.now() / 1000, it.s); } });

/* ---------------- views ---------------- */
const shortUrl = (u) => u.replace(/^https?:\/\//, "").replace(/\/$/, "");
function renderHome() {
  const root = $("sections"); root.innerHTML = "";
  for (const sec of SECTIONS) {
    const el = document.createElement("section"); el.className = "sec";
    el.innerHTML = `<h2>${esc(sec.title)}</h2><div class="cards"></div>`;
    const list = el.querySelector(".cards");
    for (const id of sec.apps) {
      const a = APPS[id];
      const card = document.createElement("div");
      card.className = "card" + (a.big ? " big" : ""); card.tabIndex = 0; card.setAttribute("role", "link");
      card.setAttribute("aria-label", a.name);
      card.innerHTML = `<span class="chev" aria-hidden="true">‹</span>
        <div class="body"><div class="tag">${esc(a.tag)}</div>
        <div class="name">${esc(a.name)}${a.badge ? `<span class="badge">${esc(a.badge)}</span>` : ""}</div>
        <div class="about">${esc(a.about)}</div>
        ${a.main ? `<a class="link" href="${esc(a.main)}" target="_blank" rel="noopener">${esc(shortUrl(a.main))}</a>` : ""}</div>`;
      card.addEventListener("click", (e) => { if (e.target.closest("a")) return; open(id); });
      card.addEventListener("keydown", (e) => { if (e.key === "Enter") open(id); });
      list.appendChild(card);
      mountArt(card, a.art);
    }
    root.appendChild(el);
  }
}
const KIND = { main: ["main", "ראשי"], stage: ["stage", "בדיקה"], siri: ["siri", "סירי"], pc: ["pc", "מחשב"] };
function renderDetail(id) {
  const a = APPS[id], d = $("detail");
  const rows = (a.links || []).map((l) => `
    <div class="lrow"><div class="lt"><div class="ll"><span class="dot ${KIND[l.k][0]}" title="${KIND[l.k][1]}"></span>${esc(l.label)}</div>
      <div class="lu">${esc(shortUrl(l.url))}</div>${l.note ? `<div class="ln">${esc(l.note)}</div>` : ""}</div>
      <button class="btn icon" data-copy="${esc(l.url)}" aria-label="העתק קישור">⧉</button>
      <a class="btn primary" href="${esc(l.url)}" target="_blank" rel="noopener">פתח</a></div>`).join("");
  d.innerHTML = `
    <div class="dhero"><button class="back" id="back">› חזרה</button>
      <div class="dhead"><div class="tag">${esc(a.tag)}</div><h1>${esc(a.name)}${a.badge ? `<span class="badge">${esc(a.badge)}</span>` : ""}</h1></div></div>
    <p class="dabout">${esc(a.desc || a.about)}</p>
    ${rows ? `<div class="group"><h3>קישורים</h3><div class="links">${rows}</div></div>` : ""}
    ${a.steps ? `<div class="group"><h3>${esc(a.stepsTitle || "איך משתמשים")}</h3><ol class="steps">${a.steps.map((s) => `<li><span>${s}</span></li>`).join("")}</ol></div>` : ""}
    <footer class="foot">AIM Links</footer>`;
  mountArt(d.querySelector(".dhero"), a.art);
  $("back").onclick = () => { if (history.state && history.state.fromHome) history.back(); else location.hash = ""; };
  d.querySelectorAll("[data-copy]").forEach((b) => b.onclick = () => copy(b.dataset.copy));
}
function open(id) { history.pushState({ fromHome: true }, "", "#" + id); route(); }
function route() {
  const id = location.hash.slice(1);
  const show = APPS[id];
  $("home").hidden = !!show; $("detail").hidden = !show;
  if (show) { renderDetail(id); scrollTo(0, 0); document.title = APPS[id].name + " · AIM Links"; }
  else { $("detail").innerHTML = ""; document.title = "AIM Links"; for (const it of live) if (!it.w) sizeItem(it); }
}
let toastT = 0;
function toast(msg) { const t = $("toast"); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 1600); }
async function copy(u) {
  try { await navigator.clipboard.writeText(u); toast("הקישור הועתק"); }
  catch (e) { const i = document.createElement("textarea"); i.value = u; document.body.appendChild(i); i.select(); try { document.execCommand("copy"); toast("הקישור הועתק"); } catch (e2) {} i.remove(); }
}
addEventListener("popstate", route);
addEventListener("hashchange", route);
renderHome();
route();
