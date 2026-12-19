/* AIM AI — the chat app for our own model (a fine-tune of Qwen3.5-9B, served by llama-server on the Mac home server).
   Vanilla PWA, no build. Backend: the `aimai` edge function on the Mac's Supabase (owner only; streams from the model;
   stores the chats). Chats are also kept on the device (IndexedDB) so the app opens and reads offline.
   UI in English by default (LTR); Settings → Language → עברית flips the whole UI to RTL Hebrew (all strings: I18N below).
   Message content always takes its own direction (dir=auto per block; code LTR). */
"use strict";

const VERSION = "0.5.0 · 2026-12-19";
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
const root = document.documentElement;
const coarse = matchMedia("(pointer: coarse)");
const MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || "");

const IC = {
  wrench: '<svg viewBox="0 0 24 24"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.1L4 16.7 7.3 20l5.3-5.3a4 4 0 0 0 5.1-5.4l-2.4 2.4-2.3-.6-.6-2.3z"/></svg>',
  globe: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.8 3.9 5.8 3.9 9s-1.3 6.2-3.9 9c-2.6-2.8-3.9-5.8-3.9-9S9.4 5.8 12 3z"/></svg>',
  page: '<svg viewBox="0 0 24 24"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/></svg>',
  mem: '<svg viewBox="0 0 24 24"><path d="M7 3.5h10a1 1 0 0 1 1 1V21l-6-4-6 4V4.5a1 1 0 0 1 1-1z"/></svg>',
  bell: '<svg viewBox="0 0 24 24"><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0"/></svg>',
  clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l10-6.5z"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  term: '<svg viewBox="0 0 24 24"><rect x="3" y="4.5" width="18" height="15" rx="3"/><path d="m7.5 9.5 3 2.5-3 2.5M12.5 15h4"/></svg>',
  vprev: '<svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>',
  vnext: '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>',
  copy: '<svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-7A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  redo: '<svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2.34 5.66"/><path d="M20 5v6h-6"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="M12 20h8M16.5 3.5a2.1 2.1 0 0 1 3 3L7.5 18.5 4 19.5l1-3.5z"/></svg>',
  chev: '<svg viewBox="0 0 24 24"><path d="m7 10 5 5 5-5"/></svg>',
  more: '<svg viewBox="0 0 24 24"><circle cx="5.5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18.5" cy="12" r="1.6"/></svg>',
  pin: '<svg viewBox="0 0 24 24"><path d="M9 4h6l-1 6 4 3v2H6v-2l4-3zM12 15v6"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/></svg>',
  pen: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
  send: '<svg viewBox="0 0 24 24"><path d="M12 18.5v-13M6.5 11 12 5.5 17.5 11"/></svg>',
  stop: '<svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2.5"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z"/></svg>',
  speak: '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
  share: '<svg viewBox="0 0 24 24"><path d="M12 15V4M7.5 8.5 12 4l4.5 4.5"/><path d="M6 12v6.5A1.5 1.5 0 0 0 7.5 20h9a1.5 1.5 0 0 0 1.5-1.5V12"/></svg>',
};

/* ======================================================================================================
   language: one table, English by default, Hebrew flips the UI to RTL (localStorage aimai-lang)
   ====================================================================================================== */
const I18N = {
  en: {
    chats: "Chats", openMenu: "Open sidebar", closeMenu: "Close sidebar", newChat: "New chat", search: "Search chats",
    notSignedIn: "Not signed in", signInAim: "Sign in with your AIM account", settings: "Settings",
    checking: "Checking…", online: "Online", slow: "Slow", offline: "Offline", loadingS: "Loading…", busyS: "Busy",
    status: "Status", latency: "Response time", lastSpeed: "Last speed", recheck: "Check again", toBottom: "Scroll to the end",
    greeting: "What are we working on?", placeholder: "Ask AIM AI", attach: "Attach photos or files",
    hintKey: "Enter to send · Shift+Enter for a new line", hintQueue: "Enter to queue · Esc to stop", queue: "Send after this answer", queueKey: "Send after this answer (Ctrl+Enter)", phQueue: "Write the next message, it waits in line", queued: "Queued", unqueue: "Remove from the queue", editQueued: "Edit", send: "Send", stop: "Stop", stopEsc: "Stop (Esc)",
    dictate: "Dictate", dictOpts: "Dictation options", recCancel: "Cancel (Esc)", recOk: "Done (Enter)", dictLang: "Language", dictAuto: "Detect automatically", dictMic: "Microphone", micDefault: "Default microphone", micN: (n) => `Microphone ${n}`, dictSend: "Send when I finish", micNo: "Voice input isn't available in this browser", micDenied: "No access to the microphone. Allow it in the browser settings", sttBusy: "Couldn't turn the speech into text right now. Try again", sttEmpty: "I didn't catch any words", recLong: "Dictation stops at 10 minutes", transcribing: "Writing it down…", runCode: "Run code to check answers", runCodeSub: "Python and JavaScript in a sandbox on the Mac", toolRun: (l) => `Running ${l}…`, toolOk: (l) => `Ran ${l}`, toolBad: (l) => `${l} error`, toolOut: "Output", toolNoOut: "No output", toolCode: "Code", toolTimeout: "Stopped: too long", chart: "Chart", run: "Run", runAgain: "Run again", runningNow: "Running…", hideOut: "Hide output", runFiles: (n) => `${n} attached file${n === 1 ? "" : "s"} in the folder`, runFail: "The sandbox on the Mac isn't answering", fixErr: "Fix this error", fixSlow: "Make it faster", fixAsk: (l) => `I ran this ${l} code and it failed. Find the cause, fix it and show the corrected code.`, fixAskSlow: (l) => `I ran this ${l} code and it was stopped for taking too long. Find what is slow, make it faster and show the corrected code.`, fixErrH: "Error:", fixOutH: "Output before the error:",
    webSearch: "Search the web", webSearchSub: "Looks things up and reads pages, with sources", searching: "Searching the web", searched: "Searched the web", nResults: (n) => (n === 1 ? "1 result" : `${n} results`), noResults: "No results", reading: (h) => `Reading ${h}…`, read: (h) => `Read ${h}`, readBad: (h) => `Couldn't open ${h}`, sources: "Sources", nSources: (n) => (n === 1 ? "1 source" : `${n} sources`), pagesRead: "Pages read", alsoFound: "Also found",
    memory: "Memory", memUse: "Use memory", memUseSub: "Keeps facts you ask it to remember, in every chat", memManage: "Saved memory", memManageBtn: "Manage", memN: (n) => (n === 0 ? "Nothing saved yet" : n === 1 ? "1 thing saved" : `${n} things saved`), memHint: "AIM AI saves a fact when you ask it to remember something, or when you tell it something lasting about yourself, and sees this list in every chat. Passwords and codes are never kept.", memAddPh: "Add something to remember…", memAdd: "Add", memEmpty: "Nothing saved yet. Say “remember that…” in any chat.", memDelAll: "Delete all memory", memDelAllQ: (n) => `Delete all ${n} saved facts?\nThis can't be undone.`, memEditQ: "Edit this memory", memDelQ: "Delete this memory?", memSaved: "Memory updated", memSame: "Already in memory", memForgot: "Removed from memory", memSaving: "Updating memory…", memBad: "Couldn't update memory", memFail: "Couldn't reach the memory on the Mac", memFull: "Memory is full (200). Delete some first", memOld: "Before:", memAddedToast: "Saved to memory", memGo: "Manage memory", memLoading: "Loading…",
    tasks: "Tasks", taskManage: "Scheduled tasks", taskN: (n) => (n === 0 ? "None yet" : n === 1 ? "1 active" : `${n} active`), taskHint: "Reminders and repeating tasks reach your phone at their time, even when the app is closed. Ask in any chat (“remind me tomorrow at 9 to…”, “every morning at 8 send me the news”), or add one here.", taskNew: "New task", taskEmpty: "No tasks yet.", taskKindR: "Reminder", taskKindT: "Task", taskTitlePh: "Name (optional)", taskTextPhR: "What should I remind you?", taskTextPhT: "What should AIM AI do each time? e.g. “Send me the main news headlines”", taskRepeat: "Repeat", rOnce: "One time", rDaily: "Every day", rWeekdays: "Sunday to Thursday", rWeekly: "On some days", rMonthly: "Every month", taskDate: "Date", taskTime: "Time", taskDay: "Day of month", taskPaused: "Paused", taskFinished: "Done", taskNext: "Next", taskLast: "Last run", taskLastOk: "sent", taskLastErr: "failed", taskRunNow: "Run now", taskRunToast: "Running now. It reaches your phone within a minute", taskDelQ: "Delete this task?", taskPast: "That time has already passed", taskFull: "Too many tasks (50). Delete some first", taskBadSched: "Pick the days and the time", taskNeedText: "Write what it should be about", taskFail: "Couldn't reach the tasks on the Mac", taskSaved: "Task scheduled", taskUpdated: "Task updated", taskSame: "Already scheduled", taskCancelled: "Task cancelled", taskSaving: "Scheduling…", taskBad: "Couldn't schedule", taskGo: "Manage tasks", taskEdit: "Edit task", taskOnOff: "On", taskSavedToast: "Saved",
    schedOnce: (d) => `Once · ${d}`, schedDaily: (tm) => `Every day at ${tm}`, schedWeekdays: (tm) => `Sunday to Thursday at ${tm}`, schedWeek: (ds, tm) => `${ds} at ${tm}`, schedMonth: (d, tm) => `Every month on day ${d} at ${tm}`, dayShort: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    disclaimer: "AIM AI is still learning. Double-check what matters.",
    dropTitle: "Drop to attach", dropSub: "Photos, documents, text and code files", close: "Close",
    general: "General", language: "Language", theme: "Appearance", dark: "Dark", light: "Light", system: "System",
    fontSize: "Text size", smaller: "Smaller", larger: "Larger", thinkOpen: "Show thinking expanded", enterSend: "Enter sends the message",
    personality: "Personalization", personaHint: "What AIM AI should know about you, and how it should answer. Sent with every chat.",
    personaPh: "For example: I'm in 12th grade. Keep it short, and show every step in math.",
    personaChips: [["Short and direct", "Keep answers short and to the point."], ["Patient teacher", "Explain like a patient teacher, step by step, with examples."], ["Developer", "I'm a developer. Be technical and give complete, exact code."]],
    creativity: "Creativity", precise: "Precise", creative: "Creative",
    account: "Account", signIn: "Sign in", signOut: "Sign out", signedInAs: "Signed in as",
    acctHint: "The same account as the AIM app. Chats are stored on our own server, the Mac.",
    shortcuts: "Keyboard shortcuts", data: "Data", deleteAll: "Delete all chats", delete: "Delete",
    welcomeTitle: "Welcome to AIM AI", signHint: "Sign in with the email and password of your AIM account.", email: "Email", password: "Password",
    sugg: [
      { b: "Solve step by step", s: "the equation x² − 5x + 6 = 0", p: "Solve $x^2-5x+6=0$ step by step and check both solutions." },
      { b: "Write code", s: "a Python function that tests for primes", p: "Write a Python function that checks whether a number is prime, with a short explanation and examples." },
      { b: "Explain it simply", s: "how a language model learns", p: "Explain in simple words how a language model like AIM AI learns from training." },
      { b: "Help me write", s: "a polite note to cancel a meeting", p: "Write a short, polite message cancelling a meeting tomorrow." },
    ],
    loadingChat: "Loading the chat…", remove: "Remove", copy: "Copy", copied: "Copied", edit: "Edit", prevVer: "Previous version", nextVer: "Next version", copyAnswer: "Copy answer", regen: "Regenerate", readAloud: "Read aloud", stopReading: "Stop reading", share: "Share",
    thinking: "Thinking…", thinkingHard: "Thinking… the Mac is working hard", secs: (n) => `${n}s`,
    thought: (n) => (n === 1 ? "Thought for 1 second" : `Thought for ${n} seconds`), thoughts: "The model's thoughts",
    stopped: "Stopped.", cut: "The answer hit the length limit. Say “continue” to keep going.", tokS: "tok/s", secShort: "s",
    errs: {
      offline: ["Our model isn't available right now", "The Mac server isn't answering, or the model hasn't started yet (it is still training). Try again when it's back."],
      loading: ["The model is loading", "This takes a few moments after the server starts. Try again shortly."],
      network: ["Can't reach the AIM server", "Check your internet connection and try again."],
      signin: ["Sign in to your AIM account", "Use the same email and password as the AIM app."],
      owner: ["This account isn't the owner's", "AIM AI is open to the owner of AIM only."],
      empty: ["The model didn't write anything", "Try asking again, maybe in other words."],
      other: ["The model didn't answer this time", "Try again in a moment."],
    },
    retry: "Try again", stillAnswering: "One moment, the model is still answering", busyOther: "The model is answering in another chat",
    stillLoading: "The chat is still loading", cancel: "Cancel", save: "Save", ok: "OK",
    maxFiles: (n) => `You can attach up to ${n} files`, imgBad: "That image could not be opened (try JPEG or PNG)", maxImgs: (n) => `Up to ${n} photos per message`, photo: "Photo",
    tooBig: "That file is too large (400 KB max)", textOnly: "Photos, documents (PDF, Word, Excel, PowerPoint), text and code files only (old .doc/.xls/.ppt: save as the new format)",
    docBad: "Couldn't read that document", docScanned: "That PDF has no text layer (a scan). Send its pages as photos instead", docBig: "That document is too large (30 MB max)", pages: (n) => `${n} page${n === 1 ? "" : "s"}`, docCut: (n) => `Long document: the first ${n} characters are attached`, reading: "Reading the file…",
    pinned: "Pinned", today: "Today", yesterday: "Yesterday", d7: "Previous 7 days", d30: "Previous 30 days", older: "Older",
    noResults: "No chats found", emptyList: "Your chats will show up here", options: "Options", rename: "Rename", pin: "Pin to top", unpin: "Unpin",
    renameQ: "New name for this chat", deleteQ: (t) => `Delete “${t}”?\nThis can't be undone.`,
    delFail: "Couldn't delete it on the server. Try again when you're online.",
    loadFailT: "Couldn't load this chat", loadFailS: "The Mac server can't be reached right now.",
    noServer: "No connection to the AIM server on the Mac.", offNote: "The model isn't running on the Mac right now (it is still training). Your chats are saved and you can read them.",
    loadingNote: "The model is starting up. This takes a few moments.", busyNote: "The model is answering another request.", slowNote: "The model is answering slowly right now.",
    signOutQ: "Sign out? This also signs you out of the AIM app on this device.", noChats: "There are no chats to delete",
    wipeQ: (n) => `Delete all ${n} chats, on the server too?\nThis can't be undone.`, deleteAllBtn: "Delete all",
    wipeFail: (n) => `${n} chats weren't deleted (no connection)`, wiped: "All chats deleted", signedInToast: "You're signed in",
    badLogin: "The email or password isn't right.", noConn: "Can't reach the server. Try again.",
    noStorage: "No access to storage on this device. Chats are kept on the server only.",
    keys: [["New chat", "O", true], ["Search chats", "K"], ["Show or hide the sidebar", "S", true], ["Settings", ","], ["Keyboard shortcuts", "/"], ["Focus the message box", "Shift Esc", null, true], ["Stop the answer", "Esc", null, true], ["Dictate", "Space", true]],
  },
  he: {
    chats: "שיחות", openMenu: "פתיחת התפריט", closeMenu: "סגירת התפריט", newChat: "שיחה חדשה", search: "חיפוש בשיחות",
    notSignedIn: "לא מחובר", signInAim: "כניסה לחשבון AIM", settings: "הגדרות",
    checking: "בודק…", online: "זמין", slow: "איטי", offline: "לא זמין", loadingS: "נטען…", busyS: "עסוק",
    status: "מצב", latency: "זמן תגובה", lastSpeed: "מהירות אחרונה", recheck: "בדוק שוב", toBottom: "לסוף השיחה",
    greeting: "על מה עובדים היום?", placeholder: "שאל את AIM AI", attach: "צירוף תמונות או קבצים",
    hintKey: "Enter לשליחה · Shift+Enter לשורה חדשה", hintQueue: "Enter לתור · Esc לעצירה", queue: "לשלוח אחרי התשובה הזאת", queueKey: "לשלוח אחרי התשובה הזאת (Ctrl+Enter)", phQueue: "כתבו את ההודעה הבאה, היא תחכה בתור", queued: "בתור", unqueue: "הסרה מהתור", editQueued: "עריכה", send: "שליחה", stop: "עצירה", stopEsc: "עצירה (Esc)",
    dictate: "הכתבה", dictOpts: "אפשרויות הכתבה", recCancel: "ביטול (Esc)", recOk: "סיום (Enter)", dictLang: "שפה", dictAuto: "זיהוי אוטומטי", dictMic: "מיקרופון", micDefault: "מיקרופון ברירת מחדל", micN: (n) => `מיקרופון ${n}`, dictSend: "לשלוח כשאני מסיים", micNo: "קלט קולי לא זמין בדפדפן הזה", micDenied: "אין גישה למיקרופון. אפשר אותה בהגדרות הדפדפן", sttBusy: "לא הצלחתי להפוך את הדיבור לטקסט כרגע. נסה שוב", sttEmpty: "לא שמעתי מילים", recLong: "ההכתבה נעצרת אחרי 10 דקות", transcribing: "כותב…", runCode: "להריץ קוד כדי לבדוק תשובות", runCodeSub: "Python ו-JavaScript בארגז חול על המק", toolRun: (l) => `מריץ ${l}…`, toolOk: (l) => `הרצתי ${l}`, toolBad: (l) => `שגיאה ב-${l}`, toolOut: "פלט", toolNoOut: "אין פלט", toolCode: "קוד", toolTimeout: "נעצר: ארוך מדי", chart: "תרשים", run: "הרצה", runAgain: "להריץ שוב", runningNow: "מריץ…", hideOut: "הסתרת הפלט", runFiles: (n) => (n === 1 ? "קובץ מצורף אחד בתיקייה" : `${n} קבצים מצורפים בתיקייה`), runFail: "ארגז החול במק לא עונה", fixErr: "תקן את השגיאה", fixSlow: "תאיץ את זה", fixAsk: (l) => `הרצתי את קוד ה-${l} הזה והוא נכשל. מצא את הסיבה, תקן אותו והצג את הקוד המתוקן.`, fixAskSlow: (l) => `הרצתי את קוד ה-${l} הזה והוא נעצר כי לקח יותר מדי זמן. מצא מה איטי, תאיץ אותו והצג את הקוד המתוקן.`, fixErrH: "השגיאה:", fixOutH: "הפלט לפני השגיאה:",
    webSearch: "חיפוש באינטרנט", webSearchSub: "מחפש וקורא דפים, עם מקורות", searching: "מחפש באינטרנט", searched: "חיפשתי באינטרנט", nResults: (n) => (n === 1 ? "תוצאה אחת" : `${n} תוצאות`), noResults: "אין תוצאות", reading: (h) => `קורא את ${h}…`, read: (h) => `קראתי את ${h}`, readBad: (h) => `לא הצלחתי לפתוח את ${h}`, sources: "מקורות", nSources: (n) => (n === 1 ? "מקור אחד" : `${n} מקורות`), pagesRead: "דפים שקראתי", alsoFound: "עוד תוצאות",
    memory: "זיכרון", memUse: "להשתמש בזיכרון", memUseSub: "שומר עובדות שביקשת שיזכור, בכל השיחות", memManage: "מה שמור בזיכרון", memManageBtn: "ניהול", memN: (n) => (n === 0 ? "עוד לא נשמר כלום" : n === 1 ? "דבר אחד שמור" : `${n} דברים שמורים`), memHint: "AIM AI שומר עובדה כשמבקשים ממנו לזכור משהו, או כשמספרים לו משהו קבוע על עצמך, ורואה את הרשימה הזו בכל שיחה. סיסמאות וקודים לא נשמרים אף פעם.", memAddPh: "להוסיף משהו לזכור…", memAdd: "הוספה", memEmpty: "עוד לא נשמר כלום. אפשר לכתוב „תזכור ש…” בכל שיחה.", memDelAll: "מחיקת כל הזיכרון", memDelAllQ: (n) => `למחוק את כל ${n} העובדות השמורות?\nאי אפשר לבטל את זה.`, memEditQ: "עריכת הזיכרון", memDelQ: "למחוק את הזיכרון הזה?", memSaved: "הזיכרון עודכן", memSame: "כבר שמור בזיכרון", memForgot: "נמחק מהזיכרון", memSaving: "מעדכן את הזיכרון…", memBad: "לא הצלחתי לעדכן את הזיכרון", memFail: "הזיכרון במק לא עונה", memFull: "הזיכרון מלא (200). צריך למחוק משהו קודם", memOld: "לפני:", memAddedToast: "נשמר בזיכרון", memGo: "ניהול הזיכרון", memLoading: "טוען…",
    tasks: "משימות", taskManage: "משימות מתוזמנות", taskN: (n) => (n === 0 ? "עוד אין" : n === 1 ? "אחת פעילה" : `${n} פעילות`), taskHint: "תזכורות ומשימות חוזרות מגיעות לטלפון בזמן שלהן, גם כשהאפליקציה סגורה. אפשר לבקש בכל שיחה („תזכיר לי מחר ב-9 ל…”, „כל בוקר ב-8 תשלח לי את החדשות”), או להוסיף כאן.", taskNew: "משימה חדשה", taskEmpty: "עוד אין משימות.", taskKindR: "תזכורת", taskKindT: "משימה", taskTitlePh: "שם (לא חובה)", taskTextPhR: "על מה להזכיר לך?", taskTextPhT: "מה AIM AI יעשה בכל פעם? למשל „תשלח לי את כותרות החדשות”", taskRepeat: "חזרה", rOnce: "פעם אחת", rDaily: "כל יום", rWeekdays: "ראשון עד חמישי", rWeekly: "בימים מסוימים", rMonthly: "כל חודש", taskDate: "תאריך", taskTime: "שעה", taskDay: "יום בחודש", taskPaused: "מושהית", taskFinished: "בוצעה", taskNext: "הבאה", taskLast: "ריצה אחרונה", taskLastOk: "נשלחה", taskLastErr: "נכשלה", taskRunNow: "להריץ עכשיו", taskRunToast: "רצה עכשיו. תגיע לטלפון תוך דקה", taskDelQ: "למחוק את המשימה?", taskPast: "השעה הזו כבר עברה", taskFull: "יותר מדי משימות (50). צריך למחוק קודם", taskBadSched: "צריך לבחור ימים ושעה", taskNeedText: "צריך לכתוב על מה", taskFail: "המשימות במק לא עונות", taskSaved: "המשימה נקבעה", taskUpdated: "המשימה עודכנה", taskSame: "כבר מתוזמנת", taskCancelled: "המשימה בוטלה", taskSaving: "קובע…", taskBad: "לא הצלחתי לקבוע", taskGo: "ניהול המשימות", taskEdit: "עריכת משימה", taskOnOff: "פעילה", taskSavedToast: "נשמר",
    schedOnce: (d) => `פעם אחת · ${d}`, schedDaily: (tm) => `כל יום ב-${tm}`, schedWeekdays: (tm) => `ראשון עד חמישי ב-${tm}`, schedWeek: (ds, tm) => `${ds} ב-${tm}`, schedMonth: (d, tm) => `כל חודש ב-${d} לחודש, ב-${tm}`, dayShort: ["א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ש׳"],
    disclaimer: "AIM AI עדיין לומד — כדאי לבדוק דברים חשובים.",
    dropTitle: "שחרר כאן כדי לצרף", dropSub: "תמונות, מסמכים, קבצי טקסט וקוד", close: "סגירה",
    general: "כללי", language: "שפה", theme: "ערכת צבעים", dark: "כהה", light: "בהיר", system: "לפי המכשיר",
    fontSize: "גודל הכתב", smaller: "קטן יותר", larger: "גדול יותר", thinkOpen: "להציג את החשיבה פתוחה", enterSend: "Enter שולח את ההודעה",
    personality: "האישיות של המודל", personaHint: "מה AIM AI צריך לדעת עליך, ואיך לענות. נשלח עם כל שיחה.",
    personaPh: "למשל: אני תלמיד י״ב, תענה קצר ובעברית, ובמתמטיקה תראה כל שלב.",
    personaChips: [["קצר ולעניין", "תענה קצר ולעניין."], ["מורה סבלני", "תסביר כמו מורה סבלני, צעד אחר צעד, עם דוגמאות."], ["מתכנת", "אני מתכנת. תענה טכני, עם קוד מלא ומדויק."]],
    creativity: "יצירתיות", precise: "מדויק", creative: "יצירתי",
    account: "החשבון", signIn: "כניסה", signOut: "יציאה", signedInAs: "מחובר:",
    acctHint: "אותו חשבון של אפליקציית AIM. השיחות נשמרות בשרת שלנו במק.",
    shortcuts: "קיצורי מקלדת", data: "נתונים", deleteAll: "מחיקת כל השיחות", delete: "מחיקה",
    welcomeTitle: "ברוך הבא ל-AIM AI", signHint: "כניסה עם אותו אימייל וסיסמה של אפליקציית AIM.", email: "אימייל", password: "סיסמה",
    sugg: [
      { b: "פתור צעד אחר צעד", s: "את המשוואה x² − 5x + 6 = 0", p: "פתור צעד אחר צעד את המשוואה $x^2-5x+6=0$, ובדוק את הפתרונות." },
      { b: "כתוב לי קוד", s: "פונקציה ב-Python שבודקת מספר ראשוני", p: "כתוב פונקציה ב-Python שבודקת אם מספר הוא ראשוני, עם הסבר קצר ודוגמאות." },
      { b: "הסבר לי בפשטות", s: "איך מודל שפה לומד", p: "הסבר לי במילים פשוטות איך מודל שפה כמו AIM AI לומד מאימון." },
      { b: "עזרה בכתיבה", s: "הודעה מנומסת לביטול פגישה", p: "נסח לי הודעה קצרה ומנומסת לביטול פגישה מחר, בעברית." },
    ],
    loadingChat: "טוען את השיחה…", remove: "הסרה", copy: "העתקה", copied: "הועתק", edit: "עריכה", prevVer: "הגרסה הקודמת", nextVer: "הגרסה הבאה", copyAnswer: "העתקת התשובה", regen: "תשובה חדשה", readAloud: "הקראה", stopReading: "עצירת ההקראה", share: "שיתוף",
    thinking: "חושב…", thinkingHard: "המודל חושב… (המק עובד קשה)", secs: (n) => `${n} שנ׳`,
    thought: (n) => (n === 1 ? "חשב שנייה אחת" : `חשב ${n} שניות`), thoughts: "המחשבות של המודל",
    stopped: "נעצר.", cut: "התשובה נקטעה — הגיעה לאורך המרבי. אפשר לכתוב ״המשך״.", tokS: "טוקנים/שנ׳", secShort: " שנ׳",
    errs: {
      offline: ["המודל שלנו לא זמין כרגע", "השרת במק לא עונה, או שהמודל עוד לא עלה (הוא עדיין באימון). ננסה שוב כשהוא יחזור."],
      loading: ["המודל נטען עכשיו", "זה לוקח כמה רגעים אחרי שהשרת עולה. נסה שוב בעוד רגע."],
      network: ["אין חיבור לשרת של AIM", "בדוק את האינטרנט ונסה שוב."],
      signin: ["צריך להיכנס לחשבון AIM", "אותו אימייל וסיסמה של אפליקציית AIM."],
      owner: ["החשבון הזה לא של הבעלים", "AIM AI פתוח רק לבעלים של AIM."],
      empty: ["המודל לא כתב כלום", "נסה לשאול שוב, אולי בניסוח אחר."],
      other: ["המודל לא ענה הפעם", "נסה שוב בעוד רגע."],
    },
    retry: "נסה שוב", stillAnswering: "רגע, המודל עוד עונה", busyOther: "המודל עונה עכשיו בשיחה אחרת",
    stillLoading: "השיחה עוד נטענת", cancel: "ביטול", save: "שמירה", ok: "אישור",
    maxFiles: (n) => `אפשר לצרף עד ${n} קבצים`, imgBad: "לא הצלחתי לפתוח את התמונה (נסה JPEG או PNG)", maxImgs: (n) => `עד ${n} תמונות בהודעה`, photo: "תמונה",
    tooBig: "קובץ גדול מדי (עד 400KB)", textOnly: "אפשר לצרף תמונות, מסמכים (PDF, Word, Excel, PowerPoint), קבצי טקסט וקוד (doc/xls/ppt ישנים: שמור בפורמט החדש)",
    docBad: "לא הצלחתי לקרוא את המסמך", docScanned: "ב-PDF הזה אין שכבת טקסט (סריקה). שלח את העמודים כתמונות", docBig: "המסמך גדול מדי (עד 30MB)", pages: (n) => n === 1 ? "עמוד אחד" : `${n} עמודים`, docCut: (n) => `מסמך ארוך: צורפו ${n} התווים הראשונים`, reading: "קורא את הקובץ…",
    pinned: "מוצמדות", today: "היום", yesterday: "אתמול", d7: "7 הימים האחרונים", d30: "30 הימים האחרונים", older: "ישנות יותר",
    noResults: "לא נמצאו שיחות", emptyList: "השיחות שלך יופיעו כאן", options: "אפשרויות", rename: "שינוי שם", pin: "הצמדה למעלה", unpin: "ביטול הצמדה",
    renameQ: "שם חדש לשיחה", deleteQ: (t) => `למחוק את השיחה ״${t}״?\nאי אפשר לבטל את זה.`,
    delFail: "לא הצלחתי למחוק בשרת — נסה שוב כשיש חיבור",
    loadFailT: "לא הצלחתי לטעון את השיחה", loadFailS: "אין חיבור לשרת במק כרגע.",
    noServer: "אין חיבור לשרת של AIM במק.", offNote: "המודל לא רץ כרגע על המק (הוא עדיין באימון). השיחות שלך שמורות, ואפשר לקרוא אותן.",
    loadingNote: "המודל עולה עכשיו — זה לוקח כמה רגעים.", busyNote: "המודל עונה כרגע לבקשה אחרת.", slowNote: "המודל עונה לאט כרגע.",
    signOutQ: "לצאת מהחשבון? זה מוציא גם מאפליקציית AIM במכשיר הזה.", noChats: "אין שיחות למחוק",
    wipeQ: (n) => `למחוק את כל ${n} השיחות, גם מהשרת?\nאי אפשר לבטל את זה.`, deleteAllBtn: "מחיקת הכול",
    wipeFail: (n) => `${n} שיחות לא נמחקו — אין חיבור`, wiped: "כל השיחות נמחקו", signedInToast: "נכנסת לחשבון",
    badLogin: "האימייל או הסיסמה לא נכונים.", noConn: "אין חיבור לשרת. נסה שוב.",
    noStorage: "אין גישה לאחסון במכשיר — השיחות יישמרו רק בשרת",
    keys: [["שיחה חדשה", "O", true], ["חיפוש בשיחות", "K"], ["הצגה או הסתרה של התפריט", "S", true], ["הגדרות", ","], ["קיצורי מקלדת", "/"], ["מעבר לתיבת ההודעה", "Shift Esc", null, true], ["עצירת התשובה", "Esc", null, true], ["הכתבה", "Space", true]],
  },
};
let LANG = root.lang === "he" ? "he" : "en";
function t(k, ...a) { const v = I18N[LANG][k] ?? I18N.en[k] ?? k; return typeof v === "function" ? v(...a) : v; }
const keyLabel = (k, shift, bare) => (bare ? k : (MAC ? "⌘" : "Ctrl") + (shift ? (MAC ? " ⇧" : " Shift") : "") + " " + k);
const keyHtml = (k, shift, bare) => keyLabel(k, shift, bare).split(" ").map((x) => `<span>${esc(x)}</span>`).join("");

/* ---------- the visible area (keyboard open = smaller), like the AIM app ----------
   iOS moves the keyboard in an animation but reports the new size late and in jumps. So while anything may be moving
   (focus in/out, a viewport event) the size is read on EVERY frame for a moment, and the page itself never scrolls. */
let kbOpen = false;
/** The keyboard's height on this phone (measured on the last open; a good first guess before that). */
const kbGuess = () => { const v = +localStorage.getItem("aimai-kbh"); return v > 150 && v < screen.height * 0.7 ? v : Math.round(screen.height * 0.4); };
(function fitViewport() {
  const vv = window.visualViewport;
  let until = 0, raf = 0, lastH = -1, lastTop = -1;
  let pre = 0;   // until this time the page keeps the room made for the keyboard (vv still reports the old size)
  const apply = () => {
    let h = Math.round(vv ? vv.height : innerHeight);
    if (pre) {
      const want = innerHeight - kbGuess();
      if (h > want + 40 && performance.now() < pre) h = want;   // the keyboard is still on its way
      else pre = 0;
    }
    if (vv && !pre && innerHeight - h > 150) { try { localStorage.setItem("aimai-kbh", String(innerHeight - h)); } catch (e) {} }
    const top = vv ? Math.max(0, Math.round(vv.offsetTop)) : 0;
    const kb = !!vv && coarse.matches && (innerHeight - h > 120 || screen.height - h > 180) && !!document.activeElement && /^(TEXTAREA|INPUT)$/.test(document.activeElement.tagName);
    if (h !== lastH) { root.style.setProperty("--app-h", h + "px"); lastH = h; }
    // never push the page down to follow an iOS pan (that moved it twice = the jump when the keyboard opens):
    // the page is already as tall as the visible area, so the pan is only undone
    if (top > 0) scrollTo(0, 0);
    lastTop = top;
    if (kb !== kbOpen) { kbOpen = kb; root.classList.toggle("kb", kb); dispatchEvent(new CustomEvent("aimai-kb", { detail: kb })); }
  };
  const loop = () => { apply(); raf = performance.now() < until ? requestAnimationFrame(loop) : 0; };
  const kick = (ms = 700) => { until = Math.max(until, performance.now() + ms); if (!raf) raf = requestAnimationFrame(loop); };
  if (vv) { vv.addEventListener("resize", () => kick()); vv.addEventListener("scroll", () => kick()); }
  addEventListener("resize", () => kick());
  addEventListener("focusin", () => kick(1100));
  // The tap on the composer is over (touchend): FIRST make room for the keyboard, THEN focus the box ourselves, in the
  // same handler. When iOS decides whether to pan, the box is already above where the keyboard will be, so it does not.
  // (On touchstart the box would move away from under the finger and the tap would miss it; on focusin it is too late.)
  addEventListener("touchend", (e) => {
    const ta = e.target && e.target.closest && e.target.closest(".composer textarea");
    if (!ta || !coarse.matches || document.activeElement === ta || kbOpen) return;
    e.preventDefault();                       // no native focus (that one pans first)
    pre = performance.now() + 900;
    lastH = -1; apply();                      // the page is now as tall as it will be with the keyboard
    void ta.offsetHeight;                     // layout now, before the focus
    ta.focus({ preventScroll: true });
    const n = ta.value.length; try { ta.setSelectionRange(n, n); } catch (e2) {}
    kick(1300);
  }, { passive: false, capture: true });
  addEventListener("focusout", () => kick(1100));
  addEventListener("scroll", () => { if (scrollY) scrollTo(0, 0); kick(); }, { passive: true });   // the page never scrolls: only the chat does
  addEventListener("orientationchange", () => { scrollTo(0, 0); kick(1500); });
  apply();
})();

/* ---------- settings (on this device) ---------- */
const S = (() => {
  const def = { font: 16, thinkOpen: false, enterSend: true, persona: "", temp: 0.6, sideHidden: false, dictLang: "", micId: "", dictSend: false, tools: true, web: true, memory: true };
  let v = def;
  try { v = { ...def, ...JSON.parse(localStorage.getItem("aimai-settings") || "{}") }; } catch (e) {}
  return new Proxy(v, { set(o, k, val) { o[k] = val; try { localStorage.setItem("aimai-settings", JSON.stringify(o)); } catch (e) {} return true; } });
})();
function applyFont() { root.style.setProperty("--fs", S.font + "px"); $("fontVal").textContent = S.font; }
applyFont();

/* ---------- small UI helpers ---------- */
let toastT;
function toast(msg, ms = 2600) { const el = $("toast"); el.textContent = msg; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, ms); }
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
      const el = document.createElement("button"); el.type = "button"; el.textContent = b.label; if (b.cls) el.className = b.cls;
      el.onclick = () => done(b.value); $("dlgBtns").appendChild(el);
    }
    dlgClose = () => done(null);
    d.onclick = (e) => { if (e.target === d) done(null); };
    d.hidden = false;
    setTimeout(() => (input !== undefined ? inp : $("dlgBtns").lastElementChild)?.focus(), 30);
    if (input !== undefined) setTimeout(() => inp.select(), 40);
  });
}
const askText = async (msg, value, ok = t("save")) => { const r = await dialog(msg, [{ label: t("cancel"), value: false, cls: "cancel" }, { label: ok, value: true, cls: "main" }], value); return r.value ? r.text.trim() : null; };
const confirmBox = async (msg, ok = t("ok"), warn = false) => (await dialog(msg, [{ label: t("cancel"), value: false, cls: "cancel" }, { label: ok, value: true, cls: warn ? "warn" : "main" }])).value === true;
async function copyText(s) {
  try { await navigator.clipboard.writeText(s); return true; } catch (e) {
    const ta = document.createElement("textarea"); ta.value = s; ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select();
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
  const box = m.querySelector(".mbox"); box.tabIndex = -1;
  setTimeout(() => { const f = m.querySelector("input:not([type=checkbox]):not([type=range])"); (f && !coarse.matches ? f : box).focus({ preventScroll: true }); }, 60);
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
  const tk = await Auth.token();
  if (!tk && needAuth) throw new AiError(401);
  let r;
  try {
    r = await fetch(`${SUPABASE_URL}/functions/v1/${FN}`, { method: "POST", signal, headers: { Authorization: `Bearer ${tk || SUPABASE_KEY}`, apikey: SUPABASE_KEY, "Content-Type": "application/json" }, body: JSON.stringify(body) });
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
      if (o.r || o.t || o.tool || o.tool_out || o.retract) onPiece(o);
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
  async tx(mode, fn) { const db = await this.open(); return new Promise((res, rej) => { const tr = db.transaction("chats", mode); const st = tr.objectStore("chats"); const out = fn(st); tr.oncomplete = () => res(out && out.result); tr.onerror = () => rej(tr.error); }); },
  all() { return this.tx("readonly", (s) => s.getAll()); },
  put(c) { const { stale, ...row } = c; return this.tx("readwrite", (s) => s.put(JSON.parse(JSON.stringify(row)))).catch(() => {}); },
  del(id) { return this.tx("readwrite", (s) => s.delete(id)).catch(() => {}); },
};

const chats = new Map();       // id → {id, title, pinned, created_at, updated_at, messages | null, dirty, synced}
let cur = null;                // the open chat (null = a new, empty one)
let busy = null;               // {chat, msg, abort}
let lastStatus = { state: "checking" }, lastSpeed = null;
let freshId = null;            // the message that just arrived (animates in once)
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
      renderer(tk) { return `<div class="mathblk"><span class="mathph" data-d="1" data-tex="${esc(tk.text)}"></span></div>`; },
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
      renderer(tk) { return `<span class="mathph" data-d="${tk.display ? 1 : 0}" data-tex="${esc(tk.text)}"></span>`; },
    },
  ],
  renderer: {
    code({ text, lang }) {
      const l = String(lang || "").trim().split(/\s+/)[0];
      const label = LANG_LABEL[l.toLowerCase()] ?? l.toLowerCase();
      return `<div class="code" data-lang="${esc(l.toLowerCase())}"><div class="code-h"><span class="lang">${esc(label || "code")}</span></div><pre><code class="hljs">${highlight(text, l)}</code></pre></div>`;
    },
    html({ text }) { return esc(text); },   // the model's raw HTML is shown as text, never run
  },
});
DOMPurify.addHook("afterSanitizeAttributes", (n) => { if (n.tagName === "A") { n.setAttribute("target", "_blank"); n.setAttribute("rel", "noopener noreferrer"); } });
const DIR_SEL = "p, ul, ol, h1, h2, h3, h4, h5, h6, blockquote";   // a list takes one direction (from its first words), so its bullets stay in one line
const majorityDir = (s) => ((s.match(/[\u0590-\u05FF\uFB1D-\uFB4F]/g) || []).length > (s.match(/[A-Za-z]/g) || []).length ? "rtl" : "ltr");   // a table: one direction for all its columns
function mdInto(el, src, live) {
  let html;
  try { html = DOMPurify.sanitize(marked.parse(String(src || "")), { ADD_ATTR: ["target", "data-tex", "data-d"], FORBID_TAGS: ["style", "form", "input", "button", "iframe"], ALLOWED_URI_REGEXP: /^(?:https?|mailto):/i }); }
  catch (e) { html = `<p>${esc(src)}</p>`; }
  el.innerHTML = html;
  el.querySelectorAll(DIR_SEL).forEach((n) => n.setAttribute("dir", "auto"));
  // after sanitising: our own pieces (copy buttons; KaTeX's trusted output in place of the math placeholders)
  el.querySelectorAll(".mathph").forEach((n) => { n.outerHTML = renderMath(n.getAttribute("data-tex") || "", n.getAttribute("data-d") === "1"); });
  el.querySelectorAll(".code-h").forEach((h) => h.insertAdjacentHTML("beforeend", `<button class="copybtn" type="button">${IC.copy}<span>${t("copy")}</span></button>`));
  if (!live) el.querySelectorAll(".code[data-lang]").forEach((b) => { const lang = RUN_LANG[b.dataset.lang]; if (lang) addRunBtn(b, lang); });
  el.querySelectorAll("table").forEach((tb) => { if (!tb.parentElement.classList.contains("tablewrap")) { const w = document.createElement("div"); w.className = "tablewrap"; w.dir = majorityDir(tb.textContent); tb.replaceWith(w); w.appendChild(tb); } });
  el.querySelectorAll("th, td").forEach((n) => n.setAttribute("dir", "auto"));
  if (live) {
    let last = el.lastElementChild;
    while (last && /^(UL|OL|BLOCKQUOTE|LI)$/.test(last.tagName) && last.lastElementChild) last = last.lastElementChild;
    const c = document.createElement("span"); c.className = "cursor";
    if (last && /^(P|LI|H\d|TD)$/.test(last.tagName)) last.appendChild(c); else el.appendChild(c);
  }
}
document.addEventListener("click", (e) => {
  const b = e.target.closest(".copybtn"); if (!b) return;
  const code = b.closest(".code")?.querySelector("pre code"); if (!code) return;
  copyText(code.textContent).then(() => flashDone(b, t("copied")));
});

/* ---------- "Run" on a Python / JavaScript block: the sandbox on the Mac (op aimai-run), with the chat's attached files ---------- */
const RUN_LANG = { python: "python", py: "python", python3: "python", javascript: "javascript", js: "javascript", node: "javascript", mjs: "javascript" };
const runCache = new Map();   // code text → {lang, out, ms} | {lang, t0} while running: the panel comes back when the message is drawn again
function addRunBtn(b, lang) {
  const code = b.querySelector("pre code")?.textContent || "";
  if (!code.trim()) return;
  b.dataset.run = lang;
  b.querySelector(".code-h").insertAdjacentHTML("beforeend", `<button class="runbtn" type="button" data-a="runblk">${IC.play}<span>${t("run")}</span></button>`);
  const r = runCache.get(code); if (r && r.lang === lang) paintRun(b, r);
}
const DOC_EXTS = new Set(["pdf", "docx", "xlsx", "xlsm", "pptx", "odt", "ods", "odp"]);
function b64Bytes(u8) { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
/** The attached files of the chat (live path, up to `upto`), as the sandbox gets them: text as is, documents as their text (+".txt"), photos as JPEG. Newest wins on a name clash. */
function sandboxFiles(c, upto) {
  const byName = new Map(); if (!c) return [];
  for (const m of c.messages) {
    if (m === upto) break;
    if (m.role !== "user") continue;
    for (const f of m.files || []) {
      let name = String(f.name || "file").split(/[\\/]/).pop() || "file", b64 = "";
      if (f.img) { const i = f.img.indexOf(","); b64 = i > 0 ? f.img.slice(i + 1) : ""; if (!/\.(jpe?g)$/i.test(name)) name = name.replace(/\.[a-z0-9]+$/i, "") + ".jpg"; }
      else { b64 = b64Bytes(new TextEncoder().encode(f.text || "")); if (DOC_EXTS.has(extOf(name))) name += ".txt"; }
      if (name.startsWith(".")) name = "_" + name;
      if (b64) { byName.delete(name); byName.set(name, { name, b64 }); }
    }
  }
  const out = []; let total = 0;
  for (const f of [...byName.values()].reverse()) { if (out.length >= 20 || (total += f.b64.length) > 24_000_000) break; out.push(f); }
  return out.reverse();
}
function paintRun(b, r) {
  const btn = b.querySelector(".runbtn"), running = !r.out;
  if (btn) { btn.disabled = running; btn.classList.toggle("busy", running); btn.innerHTML = IC.play + `<span>${esc(running ? t("runningNow") : t("runAgain"))}</span>`; }
  let p = b.nextElementSibling;
  if (!p || !p.classList.contains("runout")) { p = document.createElement("div"); p.className = "runout"; b.after(p); }
  const o = r.out, name = LANG_NAME[r.lang] || r.lang;
  if (running) { p.innerHTML = `<div class="tout"><div class="tout-h"><span class="shimmer">${esc(t("toolRun", name))}</span></div></div>`; return; }
  const outTxt = [o.stdout, o.stderr].filter(Boolean).join(o.stdout && o.stderr ? "\n" : "");
  const time = r.ms ? (r.ms / 1000).toFixed(1) + t("secShort") : "";
  p.innerHTML = `<div class="tout ${o.error ? "bad" : "ok"}"><div class="tout-h"><span>${esc(o.error ? (o.timeout ? t("toolTimeout") : t("toolBad", name)) : t("toolOut"))}${time ? ` · ${esc(time)}` : ""}${r.nf ? ` · ${esc(t("runFiles", r.nf))}` : ""}</span><button class="act rclose" type="button" data-a="runhide" aria-label="${esc(t("hideOut"))}" title="${esc(t("hideOut"))}">✕</button></div>${outTxt ? `<pre dir="ltr">${esc(outTxt.slice(0, 20000))}</pre>` : o.error ? "" : `<div class="tnone">${esc(t("toolNoOut"))}</div>`}${o.error ? `<pre class="terr" dir="ltr">${esc(o.error.slice(0, 8000))}</pre>` : ""}${o.error && !r.infra ? `<div class="tfix"><button class="fixbtn" type="button" data-a="runfix">${IC.wrench}<span>${esc(o.timeout ? t("fixSlow") : t("fixErr"))}</span></button></div>` : ""}</div>${o.images.length ? `<div class="timgs">${o.images.map((x, i) => `<button type="button" class="timg" data-rimg="${i}" aria-label="${esc(t("chart"))}"><img alt="${esc(t("chart"))}" src="data:image/png;base64,${x}"></button>`).join("")}</div>` : ""}`;
}
async function runBlock(b) {
  const lang = b.dataset.run, code = b.querySelector("pre code")?.textContent || "";
  if (!lang || !code.trim()) return;
  const m = msgOf(b), files = sandboxFiles(cur, m && m.role === "user" ? (cur.messages[cur.messages.indexOf(m) + 1] || null) : m);
  const r = { lang, t0: Date.now() }; runCache.set(code, r);
  const each = () => document.querySelectorAll(".code[data-run]").forEach((x) => { if (x.dataset.run === lang && x.querySelector("pre code")?.textContent === code) paintRun(x, r); });
  each();
  try {
    const j = await apiJson({ op: "aimai-run", lang, code, files });
    r.out = { stdout: String(j.stdout || ""), stderr: String(j.stderr || ""), error: j.error ? String(j.error) : "", timeout: !!j.timeout, images: (j.images || []).filter((x) => /^[A-Za-z0-9+/=]+$/.test(x)).slice(0, 4) };
    r.ms = j.ms || Date.now() - r.t0; r.nf = files.length;
  } catch (e) {
    r.out = { stdout: "", stderr: "", error: e.code === 401 ? t("errs").signin[0] : t("runFail"), timeout: false, images: [] }; r.ms = 0; r.infra = true;
  }
  each();
}
/** "Fix this error" under a failed run: a new message with the code, the error (its end: that is where tracebacks say why) and the output before it. Waits in the queue if an answer is still coming. */
function fixMsg(lang, code, o) {
  const name = LANG_NAME[lang] || lang, tag = lang === "python" ? "python" : "javascript";
  const c = code.length > 12000 ? code.slice(0, 12000) + "\n# …" : code;
  const err = o.error.length > 3000 ? "…" + o.error.slice(-3000) : o.error;
  const out = [o.stdout, o.stderr].filter(Boolean).join("\n").trim(), outCut = out.length > 1200 ? "…" + out.slice(-1200) : out;
  const f1 = fence(c), f2 = fence(err + outCut);
  return `${o.timeout ? t("fixAskSlow", name) : t("fixAsk", name)}\n\n${f1}${tag}\n${c.replace(/\s+$/, "")}\n${f1}\n\n${t("fixErrH")}\n${f2}\n${err.trim()}\n${f2}` + (outCut ? `\n\n${t("fixOutH")}\n${f2}\n${outCut}\n${f2}` : "");
}
function fixRun(b) {
  const lang = b.dataset.run, code = b.querySelector("pre code")?.textContent || "", r = runCache.get(code);
  if (!lang || !r || !r.out || !r.out.error || r.infra) return;
  const text = fixMsg(lang, code, r.out);
  if (busy && busy.chat === cur) { (cur.queue = cur.queue || []).push({ id: uid(), text, files: [] }); paintQueue(); paintSend(); toast(t("queued")); return; }
  send(text, []);
}
document.addEventListener("click", (e) => {
  const rb = e.target.closest("[data-a=runblk]");
  if (rb) { e.stopPropagation(); const b = rb.closest(".code"); if (b && !rb.disabled) runBlock(b); return; }
  const rf = e.target.closest("[data-a=runfix]");
  if (rf) { e.stopPropagation(); const p = rf.closest(".runout"), b = p && p.previousElementSibling; if (b) fixRun(b); return; }
  const rh = e.target.closest("[data-a=runhide]");
  if (rh) { e.stopPropagation(); const p = rh.closest(".runout"), b = p && p.previousElementSibling; const code = b && b.querySelector("pre code")?.textContent; if (code) runCache.delete(code); const btn = b && b.querySelector(".runbtn"); if (btn) btn.innerHTML = IC.play + `<span>${esc(t("run"))}</span>`; p && p.remove(); return; }
  const ri = e.target.closest("[data-rimg]");
  if (ri) { e.stopPropagation(); const img = ri.querySelector("img"); if (img) viewFile({ img: img.src, name: t("chart") }); }
}, true);

/* ---------- thinking: <think>…</think> in the text, or the server's separate reasoning pieces ---------- */
function splitThink(m) {
  let think = m.think || "", ans = m.content || "", open = false;
  const o = ans.indexOf("<think>"), c = ans.indexOf("</think>");
  if (c >= 0 && (o < 0 || o < c)) { think += ans.slice(o >= 0 ? o + 7 : 0, c); ans = ans.slice(c + 8); }
  else if (o >= 0 && !ans.slice(0, o).trim()) { think += ans.slice(o + 7); ans = ""; open = true; }
  return { think: think.trim(), ans: ans.replace(/^\s+/, ""), open };
}

/* ======================================================================================================
   the empty chat: the mark under one quiet light (CSS: .halo, .hero); on desktop the composer rises to the middle
   ====================================================================================================== */
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
function renderSugg() {
  $("sugg").innerHTML = t("sugg").map((x, i) => `<button type="button" data-i="${i}" style="--i:${i}"><b>${esc(x.b)}</b><span>${esc(x.s)}</span></button>`).join("");
}
$("sugg").addEventListener("click", (e) => { const b = e.target.closest("button[data-i]"); if (b) send(t("sugg")[+b.dataset.i].p, []); });
function setEmpty(v) {
  app.classList.toggle("is-empty", v);
  layoutEmpty();
}
/* --hdr-h / --ftr-h: the chat runs under the frosted bar and the composer. Empty + desktop: lift the composer to the
   middle with the greeting above it (--lift, --wel-top); the light sits behind the mark (--halo-y). */
function layoutEmpty() {
  const st = root.style, comp = $("composer"), cb = $("cbox"), chat = $("chat");
  st.setProperty("--hdr-h", $("top").offsetHeight + "px");
  st.setProperty("--ftr-h", comp.offsetHeight + "px");
  const empty = app.classList.contains("is-empty"), H = chat.clientHeight;
  const hero = $("hero"), em = hero.querySelector(".emblem");
  if (empty && !narrow.matches && H > 0) {
    const heroH = hero.offsetHeight, cbH = cb.offsetHeight, below = comp.offsetHeight - cb.offsetTop - cbH;
    const total = heroH + 34 + cbH + below;
    const top = Math.max($("top").offsetHeight + 12, Math.round((H - total) / 2 - H * 0.03));
    const cbTop = top + heroH + 34;
    st.setProperty("--wel-top", top + "px");
    st.setProperty("--lift", Math.min(0, Math.round(cbTop - (H - comp.offsetHeight + cb.offsetTop))) + "px");
    st.setProperty("--halo-y", Math.round(top + (em ? em.offsetTop + em.offsetHeight / 2 : 30)) + "px");
  } else {
    st.setProperty("--lift", "0px");
    if (empty && em && em.offsetParent) {
      const r = em.getBoundingClientRect(), c = chat.getBoundingClientRect();
      st.setProperty("--halo-y", Math.round(r.top - c.top + r.height / 2) + "px");
    } else st.setProperty("--halo-y", Math.round(H * 0.42) + "px");
  }
}
if (window.ResizeObserver) { const ro = new ResizeObserver(() => layoutEmpty()); ro.observe($("top")); ro.observe($("composer")); ro.observe($("chat")); }
narrow.addEventListener?.("change", layoutEmpty);
document.fonts?.ready.then(layoutEmpty);

/* ======================================================================================================
   the thread
   ====================================================================================================== */
const thread = $("thread"), scroller = $("scroller");
const nearBottom = () => scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 140;
function toBottom(smooth) { scroller.scrollTo({ top: scroller.scrollHeight, behavior: smooth ? "smooth" : "auto" }); }
/** Like ChatGPT: the question the owner just sent moves to the top of the view and the answer fills the room below it. */
function turnToTop(smooth) {
  const ai = thread.querySelector(".msg.ai.last"), me = ai && ai.previousElementSibling;
  if (!ai || !me || !me.classList.contains("me")) return toBottom();
  const topGap = (document.getElementById("top") || {}).offsetHeight || 56;
  const room = scroller.clientHeight - topGap - 12 - me.offsetHeight - 40 - (parseFloat(getComputedStyle(thread).paddingBottom) || 0);
  ai.style.minHeight = Math.max(0, room) + "px";
  thread.querySelectorAll(".msg.ai").forEach((x) => { if (x !== ai) x.style.minHeight = ""; });
  scroller.scrollTo({ top: Math.max(0, me.offsetTop - topGap - 12), behavior: smooth && !reduceMotion ? "smooth" : "auto" });
}
scroller.addEventListener("scroll", () => {
  $("toBottom").hidden = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 320;
  $("top").classList.toggle("scrolled", scroller.scrollTop > 4);
}, { passive: true });
$("toBottom").onclick = () => toBottom(true);

function renderThread() {
  thread.innerHTML = "";
  const empty = !cur || (Array.isArray(cur.messages) && !cur.messages.length);
  if (cur && cur.messages === null) thread.innerHTML = `<div class="loadmsg"><span class="mk"></span><span class="shimmer">${t("loadingChat")}</span></div>`;
  else if (!empty) { cur.messages.forEach((m) => thread.appendChild(m.role === "user" ? userEl(m) : aiEl(m))); markLast(); }
  freshId = null;
  setEmpty(empty);
  $("top").classList.toggle("scrolled", !empty && scroller.scrollTop > 4);
  $("ctitle").textContent = cur && cur.title || "";
  document.title = cur && cur.title ? cur.title + " · AIM AI" : "AIM AI";
  paintSend(); paintQueue();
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
  if (f.img) return `<span class="fchip img${removable ? "" : " view"}" ${removable ? "" : `data-view="${i}"`}><img src="${f.img}" alt="${esc(f.name || t("photo"))}" draggable="false">${removable ? `<button class="fx" type="button" data-rm="${i}" aria-label="${t("remove")}">✕</button>` : ""}</span>`;
  return `<span class="fchip${removable ? "" : " view"}" ${removable ? "" : `data-view="${i}"`}><span class="fic k-${esc(extOf(f.name))}">${esc(extOf(f.name).slice(0, 4) || "txt")}</span><span class="fn"><b>${esc(f.name)}</b><small>${f.pages ? t("pages", f.pages) + " · " : ""}${fmtSize(f.size || (f.text || "").length)}</small></span>${removable ? `<button class="fx" type="button" data-rm="${i}" aria-label="${t("remove")}">✕</button>` : ""}</span>`;
}
/* Versions (like the big apps): editing a question or regenerating an answer keeps the old branch.
   The message at a branch point carries m.sib = {list, at}: list[at] === null stands for the live tail (c.messages.slice(i)),
   every other entry is a stored tail (an array of messages, which may hold its own versions further down). */
const verCount = (m) => (m && m.sib ? m.sib.list.length : 1);
function verNav(m) {
  const n = verCount(m); if (n < 2) return "";
  const at = m.sib.at;
  return `<span class="vnav"><button class="act" type="button" data-a="vprev" aria-label="${esc(t("prevVer"))}" title="${esc(t("prevVer"))}"${at ? "" : " disabled"}>${IC.vprev}</button><span class="vn" dir="ltr">${at + 1}/${n}</span><button class="act" type="button" data-a="vnext" aria-label="${esc(t("nextVer"))}" title="${esc(t("nextVer"))}"${at < n - 1 ? "" : " disabled"}>${IC.vnext}</button></span>`;
}
/** Cut c.messages at i, keep the cut tail as a version; returns the versions record for the tail that comes next. */
function branchAt(c, i) {
  const old = c.messages[i];
  const sib = old.sib || { list: [null], at: 0 };
  delete old.sib;
  sib.list[sib.at] = c.messages.splice(i);
  sib.list.push(null); sib.at = sib.list.length - 1;
  return sib;
}
function switchVer(c, i, dir) {
  const m = c.messages[i], sib = m && m.sib; if (!sib) return null;
  const to = sib.at + dir; if (to < 0 || to >= sib.list.length || !sib.list[to]) return null;
  delete m.sib;
  sib.list[sib.at] = c.messages.splice(i);
  const tail = sib.list[to]; sib.list[to] = null; sib.at = to;
  tail[0].sib = sib;
  c.messages.push(...tail);
  return tail[0];
}
const actBtn = (a, label, icon) => `<button class="act" type="button" data-a="${a}" aria-label="${esc(label)}" title="${esc(label)}">${icon}</button>`;
function userEl(m) {
  const el = document.createElement("div"); el.className = "msg me" + (m.id === freshId ? " new" : "") + (verCount(m) > 1 ? " has-ver" : ""); el.dataset.id = m.id;
  el.innerHTML = (m.files && m.files.length ? `<div class="ufiles">${m.files.map((f, i) => fileChip(f, false, i)).join("")}</div>` : "") +
    (m.content ? `<div class="ubub" dir="auto">${esc(m.content)}</div>` : "") +
    `<div class="uacts">${verNav(m)}${actBtn("ucopy", t("copy"), IC.copy)}${actBtn("edit", t("edit"), IC.edit)}</div>`;
  return el;
}
function aiEl(m) {
  const el = document.createElement("div"); el.className = "msg ai" + (m.id === freshId ? " new" : ""); el.dataset.id = m.id;
  el.innerHTML = `<div class="abody"></div><div class="afoot"></div>`;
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
  const brief = !thinkingNow && m.thinkMs && m.thinkMs < 4000;   // ChatGPT shows nothing for a quick thought
  const early = thinkingNow && Date.now() - m.ts < 4000;
  if ((think || thinkingNow) && !brief && !early) {
    if (!det) {
      det = document.createElement("details"); det.className = "think";
      det.innerHTML = `<summary></summary><div class="tbody" dir="auto"></div>`;
      det.open = openThink.has(m.id) ? openThink.get(m.id) : !!S.thinkOpen;
      det.addEventListener("toggle", () => openThink.set(m.id, det.open));
      body.prepend(det);
    }
    const sum = det.querySelector("summary");
    const label = thinkingNow ? `<span class="shimmer">${t("thinking")}</span><span class="t">${t("secs", secs(Date.now() - m.ts))}</span>` : `<span>${m.thinkMs ? t("thought", secs(m.thinkMs)) : t("thoughts")}</span>`;
    if (sum.dataset.l !== label) { sum.innerHTML = label + IC.chev; sum.dataset.l = label; }
    const tb = det.querySelector(".tbody");
    const stick = tb.scrollHeight - tb.scrollTop - tb.clientHeight < 30;
    if (tb.textContent !== think) tb.textContent = think;
    if (thinkingNow && stick) tb.scrollTop = tb.scrollHeight;
  } else if (det) det.remove();

  let md = body.querySelector(":scope > .md");
  let wait = body.querySelector(":scope > .waiting");
  if (live && !ans && (early || (!think && !open))) {
    if (!wait) { wait = document.createElement("div"); wait.className = "waiting"; wait.innerHTML = `<span class="dot"></span><span class="shimmer"></span>`; body.appendChild(wait); }
    const s = Math.round((Date.now() - m.ts) / 1000);
    wait.children[1].textContent = s >= 25 ? t("thinkingHard") : s >= 6 ? t("thinking") : "";
  } else if (wait) wait.remove();
  const tools = m.tools || [];
  if (tools.length) {
    if (md) { md.remove(); md = null; }
    paintFlow(body, m, ans, tools, live);
    if (wait && tools.some((x) => !x.out)) wait.remove();   // the card shows the run
  } else if (ans) {
    if (!md) { md = document.createElement("div"); md.className = "md"; body.insertBefore(md, body.querySelector(":scope > .waiting")); }
    mdInto(md, ans, live);
  } else if (md) md.remove();

  if (tools.some((x) => x.name === "web_search" || x.name === "open_url")) citeLinks(body, m);
  const card = body.querySelector(":scope > .ecard"), note = body.querySelector(":scope > .note");
  if (card) card.remove(); if (note) note.remove();
  if (!live && m.err) body.insertAdjacentHTML("beforeend", errCard(m.err));
  else if (!live && (m.stopped || m.cut)) body.insertAdjacentHTML("beforeend", `<div class="note">${m.stopped ? t("stopped") : t("cut")}</div>`);

  const foot = el.querySelector(".afoot");
  if (live || (!ans && m.err)) { foot.innerHTML = ""; return; }
  const speed = m.tokens && m.ms ? (m.tokens / (m.ms / 1000)).toFixed(1) : "";
  const meta = [m.ms ? `${(m.ms / 1000).toFixed(1)}${t("secShort")}` : "", speed ? `${speed} ${t("tokS")}` : ""].filter(Boolean).join(" · ");
  el.classList.toggle("has-ver", verCount(m) > 1);
  foot.innerHTML = verNav(m) + actBtn("copy", t("copyAnswer"), IC.copy) + actBtn("speak", t("readAloud"), IC.speak) +
    (navigator.share ? actBtn("share", t("share"), IC.share) : "") + actBtn("regen", t("regen"), IC.redo) + srcBtn(m);
  const sp = body.querySelector(":scope > .srcs"); if (sp && !sp.hidden) sp.innerHTML = srcList(m);
  if (meta) foot.querySelector("[data-a=copy]").title = t("copyAnswer") + "  ·  " + meta + (m.by ? "  ·  " + m.by : "");
  foot.querySelector("[data-a=regen]").hidden = !el.classList.contains("last") || !!busy;
}
/* ---------- code runs: the answer text with a card at each place the model ran code ---------- */
const LANG_NAME = { python: "Python", javascript: "JavaScript" };
function paintFlow(body, m, ans, tools, live) {
  let flow = body.querySelector(":scope > .flow");
  if (!flow) { flow = document.createElement("div"); flow.className = "flow"; body.insertBefore(flow, body.querySelector(":scope > .waiting, :scope > .ecard, :scope > .note")); }
  const want = []; let prev = 0;
  tools.forEach((tc, i) => { const at = Math.min(tc.at || 0, ans.length); want.push(["md" + i, ans.slice(prev, at)]); want.push(["tool" + i, tc]); prev = at; });
  want.push(["md" + tools.length, ans.slice(prev)]);
  const lastMd = want.length - 1;
  want.forEach(([k, v], idx) => {
    let el = flow.querySelector(`:scope > [data-k="${k}"]`);
    if (typeof v === "string") {
      const text = v.trim() ? v : "";
      if (!el) { el = document.createElement("div"); el.className = "md"; el.dataset.k = k; }
      const sig = text + (live && idx === lastMd ? "\u0001" : "");
      if (el._sig !== sig) { el._sig = sig; if (text || (live && idx === lastMd && tools.every((x) => x.out))) mdInto(el, text, live && idx === lastMd); else el.innerHTML = ""; }
      el.hidden = !el.innerHTML;
    } else {
      if (!el) { el = document.createElement("div"); el.className = "toolwrap"; el.dataset.k = k; }
      paintTool(el, v, m);
    }
    if (flow.children[idx] !== el) flow.insertBefore(el, flow.children[idx] || null);
  });
  while (flow.children.length > want.length) flow.lastElementChild.remove();
}
function paintTool(el, tc, m) {
  if (tc.name && WEB_TOOL[tc.name]) return paintWeb(el, tc, m);
  if (tc.name && MEM_TOOL[tc.name]) return paintMemTool(el, tc);
  if (tc.name && TASK_TOOL[tc.name]) return paintTaskTool(el, tc);
  const o = tc.out, name = LANG_NAME[tc.lang] || tc.lang;
  const state = !o ? "run" : o.error ? "bad" : "ok";
  const time = !o ? t("secs", secs(Date.now() - (tc.t0 || m.ts))) : tc.ms ? (tc.ms / 1000).toFixed(1) + t("secShort") : "";
  if (el.dataset.state !== state) {
    el.dataset.state = state;
    const openNow = el.querySelector("details")?.open;
    const label = state === "run" ? `<span class="shimmer">${esc(t("toolRun", name))}</span>` : `<span>${esc(state === "ok" ? t("toolOk", name) : o.timeout ? t("toolTimeout") : t("toolBad", name))}</span>`;
    const outTxt = o ? [o.stdout, o.stderr].filter(Boolean).join(o.stdout && o.stderr ? "\n" : "") : "";
    el.innerHTML = `<details class="tool ${state}"${openNow || state === "bad" && openThink.get(m.id + tc.id) !== false ? " open" : ""}>
<summary><span class="tico">${IC.term}</span>${label}<span class="t">${esc(time)}</span>${IC.chev}</summary>
<div class="tbox"><div class="code"><div class="code-h"><span class="lang">${esc(name)}</span><button class="copybtn" type="button">${IC.copy}<span>${t("copy")}</span></button></div><pre><code class="hljs">${highlight(tc.code, tc.lang)}</code></pre></div>
${o ? `<div class="tout"><div class="tout-h">${esc(t("toolOut"))}</div>${outTxt ? `<pre dir="ltr">${esc(outTxt.slice(0, 20000))}</pre>` : o.error ? "" : `<div class="tnone">${esc(t("toolNoOut"))}</div>`}${o.error ? `<pre class="terr" dir="ltr">${esc(o.error.slice(0, 8000))}</pre>` : ""}</div>` : ""}</div></details>
${o && o.images.length ? `<div class="timgs">${o.images.map((b, i) => `<button type="button" class="timg" data-timg="${i}" aria-label="${esc(t("chart"))}"><img alt="${esc(t("chart"))}" src="data:image/png;base64,${b}"></button>`).join("")}</div>` : ""}`;
    el.querySelector("details").addEventListener("toggle", (e) => openThink.set(m.id + tc.id, e.target.open));
  } else {
    const tt = el.querySelector("summary .t"); if (tt && tt.textContent !== time) tt.textContent = time;
  }
}
/* ---------- scheduled tasks (0.5.0): the model's schedule_task / cancel_task = one quiet "Task scheduled" line that opens to it ---------- */
const TASK_TOOL = { schedule_task: 1, cancel_task: 1 };
const TASK_TZ = "Asia/Jerusalem";   // the owner's time; the server schedules in it too
function taskOut(r) {
  const x = r.task && typeof r.task === "object" ? r.task : null, ops = { add: 1, update: 1, same: 1, delete: 1 };
  return { error: r.error ? String(r.error).slice(0, 300) : "", task: x && ops[x.op] ? { op: x.op, id: String(x.id || "").slice(0, 64), title: String(x.title || "").slice(0, 200), kind: x.kind === "task" ? "task" : "reminder", text: String(x.text || "").slice(0, 600), sched: x.sched && typeof x.sched === "object" ? x.sched : {}, next_run: x.next_run || null } : null };
}
/** A schedule in words, in the app's language (or "en" for the model's history). */
function schedWords(sc, lang) {
  const L = lang || LANG, T = (k, ...a) => { const v = I18N[L][k] ?? I18N.en[k]; return typeof v === "function" ? v(...a) : v; };
  sc = sc || {};
  if (sc.type === "once") { const [d, tm] = String(sc.at || "").split("T"); const dt = new Date(d + "T12:00:00Z"); return T("schedOnce", (isNaN(dt) ? d : dt.toLocaleDateString(L === "he" ? "he-IL" : "en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })) + ", " + (tm || "")); }
  if (sc.type === "daily") return T("schedDaily", sc.time || "");
  if (sc.type === "weekly") { const ds = (sc.days || []).map(Number); return ds.join() === "0,1,2,3,4" ? T("schedWeekdays", sc.time || "") : T("schedWeek", ds.map((d) => T("dayShort")[d]).join(L === "he" ? ", " : ", "), sc.time || ""); }
  if (sc.type === "monthly") return T("schedMonth", sc.day, sc.time || "");
  return "";
}
const taskWhen = (iso) => { try { return new Date(iso).toLocaleString(LANG === "he" ? "he-IL" : "en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: TASK_TZ }); } catch (e) { return ""; } };
function paintTaskTool(el, tc) {
  const o = tc.out, x = o && o.task;
  const state = !o ? "run" : o.error || !x ? "bad" : "ok";
  const sig = state + (x ? x.op + x.id : "");
  if (el.dataset.state === sig) return;
  el.dataset.state = sig;
  const label = state === "run" ? `<span class="shimmer">${esc(t("taskSaving"))}</span>` : esc(state === "bad" ? t("taskBad") : x.op === "delete" ? t("taskCancelled") : x.op === "same" ? t("taskSame") : x.op === "update" ? t("taskUpdated") : t("taskSaved"));
  const body = state === "run" ? "" : `<div class="tbox mbx">${x ? `<p class="mfact${x.op === "delete" ? " gone" : ""}" dir="auto"><b>${esc(x.title)}</b></p><p class="tsched">${esc(schedWords(x.sched))}${x.op !== "delete" && x.next_run ? ` · ${esc(t("taskNext"))}: ${esc(taskWhen(x.next_run))}` : ""}</p>${x.kind === "task" && x.text ? `<p class="mold" dir="auto">${esc(x.text)}</p>` : ""}` : tc.q ? `<p class="mfact" dir="auto">${esc(tc.q)}</p>` : ""}${o && o.error ? `<div class="werr">${esc(o.error)}</div>` : ""}<button class="ghost sm taskgo" type="button">${IC.clock}<span>${esc(t("taskGo"))}</span></button></div>`;
  el.innerHTML = `<details class="tool mem task ${state}"><summary><span class="tico">${x && x.kind === "task" ? IC.clock : IC.bell}</span><span class="wl">${label}</span>${body ? IC.chev : ""}</summary>${body}</details>`;
  if (!body) el.querySelector("summary").addEventListener("click", (e) => e.preventDefault());
  const go = el.querySelector(".taskgo"); if (go) go.onclick = () => openTasks();
}
/* ---------- memory (0.4.0): the model's remember / forget calls = one quiet "Memory updated" line that opens to the fact ---------- */
const MEM_TOOL = { remember: 1, forget: 1 };
/** The server's tool_out for remember / forget → what we keep with the chat. */
function memOut(r) {
  const x = r.mem && typeof r.mem === "object" ? r.mem : null, ops = { add: 1, update: 1, same: 1, delete: 1 };
  return { error: r.error ? String(r.error).slice(0, 300) : "", mem: x && ops[x.op] ? { op: x.op, id: String(x.id || "").slice(0, 64), text: String(x.text || "").slice(0, 500), ...(x.old ? { old: String(x.old).slice(0, 500) } : {}) } : null };
}
function paintMemTool(el, tc) {
  const o = tc.out, x = o && o.mem;
  const state = !o ? "run" : o.error || !x ? "bad" : "ok";
  const sig = state + (x ? x.op : "");
  if (el.dataset.state === sig) return;
  el.dataset.state = sig;
  const label = state === "run" ? `<span class="shimmer">${esc(t("memSaving"))}</span>` : esc(state === "bad" ? t("memBad") : x.op === "delete" ? t("memForgot") : x.op === "same" ? t("memSame") : t("memSaved"));
  const fact = x ? x.text : tc.q;
  const body = state === "run" ? "" : `<div class="tbox mbx">${fact ? `<p class="mfact${x && x.op === "delete" ? " gone" : ""}" dir="auto">${esc(fact)}</p>` : ""}${x && x.old && x.old !== x.text ? `<p class="mold" dir="auto"><span>${esc(t("memOld"))}</span> ${esc(x.old)}</p>` : ""}${o && o.error ? `<div class="werr">${esc(o.error)}</div>` : ""}<button class="ghost sm memgo" type="button">${IC.mem}<span>${esc(t("memGo"))}</span></button></div>`;
  el.innerHTML = `<details class="tool mem ${state}"><summary><span class="tico">${IC.mem}</span><span class="wl">${label}</span>${body ? IC.chev : ""}</summary>${body}</details>`;
  if (!body) el.querySelector("summary").addEventListener("click", (e) => e.preventDefault());
  const go = el.querySelector(".memgo"); if (go) go.onclick = () => openMemory();
}
/* ---------- web search + page reads: one quiet card each; links in the answer to those pages become source chips ---------- */
const WEB_TOOL = { web_search: 1, open_url: 1 };
const safeUrl = (u) => { try { const x = new URL(String(u)); return /^https?:$/.test(x.protocol) ? x.href : ""; } catch { return ""; } };
const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };
const favUrl = (h) => "https://icons.duckduckgo.com/ip3/" + encodeURIComponent(h) + ".ico";
const fav = (h) => (h ? `<img class="fav" alt="" loading="lazy" referrerpolicy="no-referrer" src="${esc(favUrl(h))}" onerror="this.style.visibility='hidden'">` : "");
/** The server's tool_out for a web tool → what we keep with the chat (no page text, just enough for the card). */
function webOut(r) {
  const o = { error: r.error ? String(r.error).slice(0, 500) : "" };
  if (Array.isArray(r.results)) o.results = r.results.slice(0, 8).map((x) => ({ title: String(x.title || "").slice(0, 200), url: safeUrl(x.url), snippet: String(x.snippet || "").slice(0, 400) })).filter((x) => x.url);
  if (r.url !== undefined) { o.url = safeUrl(r.url); o.title = String(r.title || "").slice(0, 200); o.chars = Number(r.chars) || 0; o.preview = String(r.preview || "").slice(0, 600); }
  return o;
}
function paintWeb(el, tc, m) {
  const o = tc.out, search = tc.name === "web_search";
  const state = !o ? "run" : o.error ? "bad" : "ok";
  const host = search ? "" : hostOf(tc.q) || tc.q.slice(0, 60);
  const sig = state + (o && o.results ? o.results.length : "");
  if (el.dataset.state === sig) return;
  el.dataset.state = sig;
  const openNow = el.querySelector("details")?.open;
  let label, extra = "", body = "";
  if (search) {
    label = state === "run" ? `<span class="shimmer">${esc(t("searching"))}</span>` : esc(t("searched"));
    extra = `<span class="wq" dir="auto">${esc(tc.q)}</span>` + (o && !o.error ? `<span class="t">${esc(o.results && o.results.length ? t("nResults", o.results.length) : t("noResults"))}</span>` : "");
    if (o && o.results && o.results.length) body = `<ol class="wres">${o.results.map((x) => { const h = hostOf(x.url); return `<li><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${fav(h)}<span class="wt" dir="auto">${esc(x.title || h)}</span><span class="wh">${esc(h)}</span></a>${x.snippet ? `<p dir="auto">${esc(x.snippet)}</p>` : ""}</li>`; }).join("")}</ol>`;
    else if (o && o.error) body = `<div class="werr">${esc(o.error)}</div>`;
  } else {
    label = state === "run" ? `<span class="shimmer">${esc(t("reading", host))}</span>` : esc(state === "ok" ? t("read", host) : t("readBad", host));
    if (o && !o.error) body = `<div class="wpage"><a href="${esc(o.url || safeUrl(tc.q))}" target="_blank" rel="noopener noreferrer">${fav(host)}<span class="wt" dir="auto">${esc(o.title || host)}</span></a>${o.preview ? `<p dir="auto">${esc(o.preview)}${o.chars > o.preview.length ? "…" : ""}</p>` : ""}</div>`;
    else if (o && o.error) body = `<div class="werr">${esc(o.error)}</div>`;
  }
  el.innerHTML = `<details class="tool web ${state}"${openNow ? " open" : ""}><summary><span class="tico">${search ? IC.globe : fav(host) || IC.page}</span><span class="wl">${label}${extra}</span>${body ? IC.chev : ""}</summary>${body ? `<div class="tbox">${body}</div>` : ""}</details>`;
  if (!body) el.querySelector("summary").addEventListener("click", (e) => e.preventDefault());
}
/** The "Sources" pill in an answer's footer: the first three site icons + the count; it opens the list under the answer. */
function srcBtn(m) {
  const src = webSources(m); if (!src.length) return "";
  const hs = [...new Set(src.map((x) => hostOf(x.url)))].slice(0, 3);
  return `<button class="srcbtn" type="button" data-a="sources" aria-label="${esc(t("nSources", src.length))}"><span class="favs">${hs.map(fav).join("")}</span><span>${esc(t("sources"))}</span><span class="n">${src.length}</span></button>`;
}
function srcList(m) {
  return `<div class="srch">${esc(t("sources"))}</div><ol>${webSources(m).map((x) => { const h = hostOf(x.url); return `<li><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${fav(h)}<span class="wt" dir="auto">${esc(x.title || h)}</span><span class="wh">${esc(h)}</span></a></li>`; }).join("")}</ol>`;
}
/** Every web page an answer used: the pages it read first, then the search hits it linked to. */
function webSources(m) {
  const read = [], seen = new Set(), hits = new Map();
  for (const tc of m.tools || []) {
    if (tc.name === "open_url" && tc.out && !tc.out.error) { const u = tc.out.url || safeUrl(tc.q); if (u && !seen.has(u)) { seen.add(u); read.push({ url: u, title: tc.out.title || hostOf(u) }); } }
    if (tc.name === "web_search" && tc.out && tc.out.results) for (const x of tc.out.results) if (!hits.has(x.url)) hits.set(x.url, x);
  }
  const ans = splitThink(m).ans, linked = [];
  for (const [u, x] of hits) if (!seen.has(u) && ans.includes(u)) { seen.add(u); linked.push({ url: u, title: x.title || hostOf(u) }); }
  return [...read, ...linked];
}
/** Links in the answer that point at a page the answer searched or read → small chips with the site's icon. */
function citeLinks(root, m) {
  const known = new Set();
  for (const tc of m.tools || []) {
    if (tc.name === "open_url") { known.add(tc.q); if (tc.out && tc.out.url) known.add(tc.out.url); }
    if (tc.name === "web_search" && tc.out && tc.out.results) tc.out.results.forEach((x) => known.add(x.url));
  }
  if (!known.size) return;
  const norm = (u) => String(u).replace(/[#?].*$/, "").replace(/\/+$/, "");
  const kn = new Set([...known].map(norm));
  root.querySelectorAll(".md a[href]").forEach((a) => {
    if (a.classList.contains("cite")) return;
    const h = a.getAttribute("href");
    if (!kn.has(norm(h))) return;
    const host = hostOf(h);
    a.classList.add("cite"); a.target = "_blank"; a.rel = "noopener noreferrer"; a.title = h;
    a.insertAdjacentHTML("afterbegin", fav(host));
    // "([python.org](…))" → drop the brackets around the chip
    const p = a.previousSibling, n = a.nextSibling;
    if (p && p.nodeType === 3 && /\($/.test(p.nodeValue) && n && n.nodeType === 3 && /^\)/.test(n.nodeValue)) { p.nodeValue = p.nodeValue.replace(/\s*\($/, " "); n.nodeValue = n.nodeValue.slice(1); }
  });
}
function errCard(code) {
  const e = t("errs")[code] || t("errs").other;
  const soft = code === "offline" || code === "loading";
  return `<div class="ecard${soft ? " off" : ""}"><div><b>${e[0]}</b><br>${e[1]}</div><div class="ebtns">${code === "signin" ? `<button class="primary sm" type="button" data-a="signin">${t("signIn")}</button>` : `<button class="primary sm" type="button" data-a="retry">${t("retry")}</button>`}</div></div>`;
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
  const ti = e.target.closest("[data-timg]");
  if (ti) { const m = msgOf(ti), k = ti.closest(".toolwrap")?.dataset.k; const tc = m && m.tools && m.tools[+String(k).slice(4)]; const b = tc && tc.out && tc.out.images[+ti.dataset.timg]; if (b) viewFile({ img: "data:image/png;base64," + b, name: t("chart") }); return; }
  const v = e.target.closest("[data-view]");
  if (v) { const m = msgOf(v); const f = m && m.files[+v.dataset.view]; if (f) viewFile(f); return; }
  const bub = e.target.closest(".ubub");
  if (bub && coarse.matches) { bub.closest(".msg").classList.toggle("acts-on"); return; }   // touch: tap a message for its actions
  const b = e.target.closest("[data-a]"); if (!b) return;
  const el = b.closest(".msg"); const m = msgOf(b);
  const a = b.dataset.a;
  if (a === "signin") { needSignIn(); return; }
  if (!m) return;
  if (a === "copy") { await copyText(splitThink(m).ans); flashDone(b); }
  else if (a === "ucopy") { await copyText(m.content); flashDone(b); }
  else if (a === "speak") readAloud(b, m);
  else if (a === "share") { try { await navigator.share({ text: splitThink(m).ans }); } catch (e) { /* closed */ } }
  else if (a === "regen" || a === "retry") regenerate(m);
  else if (a === "sources") {
    const body = el.querySelector(".abody"); let sp = body && body.querySelector(":scope > .srcs");
    if (!body) return;
    if (!sp) { sp = document.createElement("div"); sp.className = "srcs"; sp.hidden = true; body.appendChild(sp); }
    sp.hidden = !sp.hidden; if (!sp.hidden) sp.innerHTML = srcList(m);
    b.classList.toggle("on", !sp.hidden); b.setAttribute("aria-expanded", String(!sp.hidden));
  }
  else if (a === "edit") startEdit(el, m);
  else if (a === "vprev" || a === "vnext") {
    if (busy && busy.chat === cur) { toast(t("stillAnswering")); return; }
    const top = el.getBoundingClientRect().top;
    const nm = switchVer(cur, cur.messages.indexOf(m), a === "vprev" ? -1 : 1); if (!nm) return;
    renderThread();
    const ne = thread.querySelector(`.msg[data-id="${nm.id}"]`);
    if (ne) scroller.scrollTop += ne.getBoundingClientRect().top - top;   // the switched message stays where the finger is
    renderList(); persist(cur);
  }
});
let reading = null;
function readAloud(b, m) {
  const ss = window.speechSynthesis; if (!ss) return;
  const was = reading; ss.cancel(); if (reading) { reading.classList.remove("on"); reading = null; }
  if (was === b) return;   // the second tap stops it
  const text = splitThink(m).ans.replace(/```[\s\S]*?```/g, " ").replace(/\$\$[\s\S]*?\$\$/g, " ").replace(/[#*_`>|$\\]/g, "").replace(/\s+/g, " ").trim();
  if (!text) return;
  const u = new SpeechSynthesisUtterance(text.slice(0, 6000));
  u.lang = /[\u0590-\u05FF]/.test(text) ? "he-IL" : "en-US";
  u.onend = u.onerror = () => { b.classList.remove("on"); if (reading === b) reading = null; };
  reading = b; b.classList.add("on"); ss.speak(u);
}
const msgOf = (node) => { const el = node.closest(".msg"); return el && cur && cur.messages ? cur.messages.find((x) => x.id === el.dataset.id) : null; };
function viewFile(f) {
  dialog(f.img ? "" : f.name, [{ label: t("close"), value: true, cls: "main" }]);
  if (f.img) { $("dlgMsg").innerHTML = `<div class="iview"><img src="${f.img}" alt="${esc(f.name || t("photo"))}"></div>`; return; }
  $("dlgMsg").innerHTML = `<b dir="ltr">${esc(f.name)}</b><div class="fview"><pre>${esc(f.text.slice(0, 200_000))}</pre></div>`;
}
function startEdit(el, m) {
  if (busy) { toast(t("stillAnswering")); return; }
  const bub = el.querySelector(".ubub"), acts = el.querySelector(".uacts");
  const box = document.createElement("div"); box.className = "editbox";
  box.innerHTML = `<textarea dir="auto"></textarea><div class="ebtns"><button class="ghost sm" type="button" data-e="x">${t("cancel")}</button><button class="primary sm" type="button" data-e="ok">${t("send")}</button></div>`;
  const ta = box.querySelector("textarea"); ta.value = m.content;
  if (bub) bub.replaceWith(box); else el.insertBefore(box, acts);
  acts.hidden = true;
  const grow = () => { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, innerHeight * 0.4) + "px"; };
  ta.addEventListener("input", grow); setTimeout(() => { grow(); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }, 20);
  const cancel = () => renderThread();
  ta.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); cancel(); }
    else if (ev.key === "Enter" && !ev.shiftKey && !ev.isComposing && (ev.ctrlKey || ev.metaKey || (!coarse.matches && S.enterSend))) { ev.preventDefault(); ok(); }
  });
  const ok = () => {
    const tx = ta.value.trim(); if (!tx && !(m.files && m.files.length)) return;
    const i = cur.messages.indexOf(m);
    const sib = branchAt(cur, i);   // the old question and its answers stay as a version (‹ 1/2 ›)
    const nm = { ...m, id: uid(), content: tx, ts: Date.now() }; delete nm.sib; delete nm.fresh;
    nm.sib = sib;
    cur.messages.push(nm);
    cur.updated_at = nowIso();
    renderThread(); toBottom();
    generate(cur);
  };
  box.querySelector("[data-e=x]").onclick = cancel;
  box.querySelector("[data-e=ok]").onclick = ok;
}
function regenerate(m) {
  if (busy) { toast(t("stillAnswering")); return; }
  const i = cur.messages.indexOf(m); if (i < 0) return;
  let sib = null;
  if (m.role === "assistant" && (splitThink(m).ans || "").trim() && !m.err) sib = branchAt(cur, i);   // keep the old answer (‹ 1/2 ›)
  else { sib = m.sib || null; cur.messages.splice(i); }   // an error or empty answer is not worth keeping
  renderThread();
  generate(cur, sib);
}

/* ======================================================================================================
   sending and streaming
   ====================================================================================================== */
const input = $("input");
let atts = [];   // [{name, size, text}]
function autoGrow() { input.style.height = "auto"; input.style.height = Math.min(input.scrollHeight, innerHeight * 0.38) + "px"; }
function paintSend() {
  const s = $("sendBtn");
  const mine = !!(busy && busy.chat === cur);
  if (s.classList.contains("stop") !== mine) { s.classList.toggle("stop", mine); s.innerHTML = mine ? IC.stop : IC.send; s.classList.remove("pop-in"); void s.offsetWidth; s.classList.add("pop-in"); }
  else if (!s.firstElementChild) s.innerHTML = IC.send;
  s.setAttribute("aria-label", mine ? t("stop") : t("send"));
  s.title = mine ? t("stopEsc") : t("send");
  const has = !!(input.value.trim() || atts.length) && docsReading === 0;
  s.disabled = !mine && !has;   // busy in another chat: the arrow queues the message here
  if (!mine && busy) s.title = t("queueKey");
  const qb = $("queueBtn"); qb.hidden = !(mine && has); qb.title = coarse.matches ? t("queue") : t("queueKey");
  const ph = busy ? t("phQueue") : t("placeholder");
  if (input.placeholder !== ph) input.placeholder = ph;
  const hk = $("hintKey"), hkT = busy ? t("hintQueue") : t("hintKey"); if (hk.textContent !== hkT) hk.textContent = hkT;
}
/* ---------- queue: a message sent while the model is still answering waits in line and goes when the answer ends ---------- */
const msgFiles = (files) => files.map((f) => (f.img ? { name: f.name, size: f.size, img: f.img, w: f.w, h: f.h } : { name: f.name, size: f.size, text: f.text, ...(f.pages ? { pages: f.pages } : {}) }));
function queueFromInput() {
  const tx = input.value.trim();
  if ((!tx && !atts.length) || docsReading > 0) return;
  if (!Auth.read()) { needSignIn(); return; }
  if (!cur) {
    const now = nowIso();
    cur = { id: uid(), title: titleFrom(tx, atts), pinned: false, created_at: now, updated_at: now, messages: [], dirty: true };
    chats.set(cur.id, cur); setHash();
  }
  (cur.queue = cur.queue || []).push({ id: uid(), text: tx, files: msgFiles(atts) });
  input.value = ""; atts = []; paintAtts(); autoGrow(); paintQueue(); paintSend();
}
function paintQueue() {
  const box = $("queued"), q = (cur && cur.queue) || [];
  box.hidden = !q.length;
  const seen = paintQueue.seen || (paintQueue.seen = new Set());   // only a newly queued item animates in
  box.innerHTML = q.map((x, i) => `<div class="qitem${seen.has(x.id) ? "" : " new"}" data-i="${i}"><span class="qk">${t("queued")}</span><span class="qt" dir="auto">${esc(x.text || (x.files[0] && x.files[0].name) || "")}</span>${x.files.length ? `<span class="qf">+${x.files.length}</span>` : ""}${actBtn("qedit", t("editQueued"), IC.edit)}<button class="act" type="button" data-a="qrm" aria-label="${esc(t("unqueue"))}" title="${esc(t("unqueue"))}">✕</button></div>`).join("");
  q.forEach((x) => seen.add(x.id));
}
$("queued").addEventListener("click", (e) => {
  const b = e.target.closest("[data-a]"); if (!b || !cur || !cur.queue) return;
  const i = +b.closest(".qitem").dataset.i, x = cur.queue[i]; if (!x) return;
  cur.queue.splice(i, 1);
  if (b.dataset.a === "qedit") {   // back into the box (after whatever is already typed there)
    input.value = input.value.trim() ? input.value.trim() + "\n\n" + x.text : x.text;
    atts = [...atts, ...x.files].slice(0, MAX_FILES); paintAtts(); autoGrow(); input.focus();
  }
  paintQueue(); paintSend();
});
$("queueBtn").onclick = () => queueFromInput();
/** After an answer ends: the next queued message (this chat first) is sent. */
function runQueue(first) {
  if (busy) return;
  const c = [first, ...chats.values()].find((x) => x && x.queue && x.queue.length && Array.isArray(x.messages)); if (!c) return;
  const x = c.queue.shift();
  const m = { id: uid(), role: "user", content: x.text, files: x.files, ts: Date.now() };
  c.messages.push(m); c.updated_at = nowIso();
  if (cur === c) { freshId = m.id; renderThread(); }
  paintQueue(); renderList();
  generate(c);
}
input.addEventListener("input", () => { autoGrow(); paintSend(); });
input.addEventListener("keydown", (e) => {
  if (e.key !== "Enter" || e.shiftKey || e.isComposing) return;
  if (e.ctrlKey || e.metaKey || (!coarse.matches && S.enterSend)) { e.preventDefault(); if (busy) queueFromInput(); else sendFromInput(); }
});
$("sendBtn").onclick = () => { if (busy && busy.chat === cur) stopNow(); else if (busy) queueFromInput(); else sendFromInput(); };
function stopNow() { if (busy) busy.abort.abort(); }
function sendFromInput() {
  const tx = input.value.trim();
  if ((!tx && !atts.length) || docsReading > 0) return;
  if (send(tx, atts)) { input.value = ""; atts = []; paintAtts(); autoGrow(); }
}
function titleFrom(text, files) {
  const s = String(text || "").replace(/[`*_#>$\\]/g, "").replace(/\s+/g, " ").trim();
  if (s) return s.length > 52 ? s.slice(0, 50).replace(/\s+\S*$/, "") + "…" : s;
  return files && files[0] ? files[0].name : t("newChat");
}
/** Returns true if the message was taken. */
function send(text, files) {
  if (busy) { toast(busy.chat === cur ? t("stillAnswering") : t("busyOther")); return false; }
  if (!Auth.read()) { needSignIn(); return false; }
  if (!cur) {
    const now = nowIso();
    cur = { id: uid(), title: titleFrom(text, files), pinned: false, created_at: now, updated_at: now, messages: [], dirty: true };
    chats.set(cur.id, cur); setHash();
  }
  if (cur.messages === null) { toast(t("stillLoading")); return false; }
  const m = { id: uid(), role: "user", content: text, files: msgFiles(files), ts: Date.now() };
  cur.messages.push(m);
  cur.updated_at = nowIso();
  freshId = m.id;
  if (coarse.matches && document.activeElement) document.activeElement.blur();
  renderThread(); renderList();
  if (navigator.vibrate && coarse.matches) try { navigator.vibrate(6); } catch (e) {}
  generate(cur);
  return true;
}
function fence(text) { let f = "```"; while (text.includes(f)) f += "`"; return f; }
/** A user turn for the model: a string, or OpenAI parts (images first, then the text) when it carries photos we still send. */
function userContent(m, withImgs) {
  const fs = m.files || [], imgs = fs.filter((f) => f.img);
  const parts = fs.filter((f) => !f.img).map((f) => { const fc = fence(f.text || ""); return `Attached file: ${f.name}\n${fc}${extOf(f.name)}\n${f.text || ""}\n${fc}`; });
  if (imgs.length && !withImgs) parts.unshift(`[${imgs.length} photo${imgs.length > 1 ? "s" : ""} attached here earlier, no longer shown]`);
  if (m.content) parts.push(m.content);
  const text = parts.join("\n\n");
  if (!imgs.length || !withImgs) return text;
  return [...imgs.map((f) => ({ type: "image_url", image_url: { url: f.img } })), ...(text ? [{ type: "text", text }] : [])];
}
const SEND_IMGS = 4;   // only the newest photos travel with each request (the server keeps 4 as well)
const asParts = (c) => (typeof c === "string" ? (c ? [{ type: "text", text: c }] : []) : c);
const hasText = (c) => (typeof c === "string" ? !!c.trim() : c.length > 0);
function historyFor(c, upto) {
  const msgs = []; for (const m of c.messages) { if (m === upto) break; msgs.push(m); }
  const withImg = new Set(); let n = 0;
  for (let k = msgs.length - 1; k >= 0; k--) {
    const m = msgs[k], k2 = m.role === "user" ? (m.files || []).filter((f) => f.img).length : 0;
    if (k2 && n + k2 <= SEND_IMGS) { withImg.add(m); n += k2; }
  }
  const out = [];
  for (const m of msgs) {
    const content = m.role === "user" ? userContent(m, withImg.has(m)) : aiHistoryText(m);
    if (!hasText(content)) continue;
    const last = out[out.length - 1];
    if (last && last.role === m.role) {   // never two turns of the same side in a row
      if (typeof last.content === "string" && typeof content === "string") last.content += "\n\n" + content;
      else last.content = [...asParts(last.content), ...asParts(content)];
    } else out.push({ role: m.role, content });
  }
  return out;
}
/** An earlier answer as the model reads it back: its text with each code run (code + short output) where it happened. */
function aiHistoryText(m) {
  const ans = splitThink(m).ans, tools = m.tools || [];
  if (!tools.length) return ans;
  const cut = (x, n) => (x.length <= n ? x : x.slice(0, n) + "\n…");
  let out = "", prev = 0;
  for (const tc of tools) {
    const at = Math.min(tc.at || 0, ans.length);
    out += ans.slice(prev, at); prev = at;
    if (tc.name === "web_search") { const r = (tc.out && tc.out.results) || []; out += `\n\n[I searched the web for "${tc.q}"${r.length ? ": " + r.slice(0, 5).map((x, i) => `${i + 1}. ${x.title} ${x.url}`).join("; ") : tc.out && tc.out.error ? ": failed" : ": no results"}]\n\n`; continue; }
    if (tc.name === "open_url") { out += `\n\n[I read ${tc.q}${tc.out && !tc.out.error ? ` ("${tc.out.title}")` : ": it did not open"}]\n\n`; continue; }
    if (TASK_TOOL[tc.name]) { const x = tc.out && tc.out.task; out += x ? `\n\n[${x.op === "delete" ? "I cancelled the task" : x.op === "same" ? "Already scheduled" : x.op === "update" ? "I updated the task" : "I scheduled"} ${x.id} ${x.kind} "${x.title}": ${schedWords(x.sched, "en")}]\n\n` : `\n\n[Nothing was scheduled${tc.out && tc.out.error ? ": " + tc.out.error : ""}]\n\n`; continue; }
    if (MEM_TOOL[tc.name]) { const x = tc.out && tc.out.mem; out += x ? `\n\n[${x.op === "delete" ? "I removed from memory" : x.op === "same" ? "Already in memory" : x.op === "update" ? "I updated memory" : "I saved to memory"}: "${x.text}"]\n\n` : `\n\n[Memory was not changed${tc.out && tc.out.error ? ": " + tc.out.error : ""}]\n\n`; continue; }
    const o = tc.out || {}, res = [o.stdout && cut(o.stdout, 1500), o.error && cut(o.error, 800)].filter(Boolean).join("\n") || "(no output)";
    out += `\n\n[I ran this ${tc.lang} in the sandbox]\n\`\`\`${tc.lang}\n${cut(tc.code, 4000)}\n\`\`\`\nOutput:\n\`\`\`\n${res}\n\`\`\`${o.images && o.images.length ? `\n[${o.images.length} chart(s) shown]` : ""}\n\n`;
  }
  return (out + ans.slice(prev)).trim();
}
async function generate(c, sib) {
  const m = { id: uid(), role: "assistant", content: "", think: "", ts: Date.now() };
  if (sib) m.sib = sib;
  c.messages.push(m);
  busy = { chat: c, msg: m, abort: new AbortController() };
  if (cur === c) {
    freshId = m.id; thread.appendChild(aiEl(m)); freshId = null; markLast();
    let done = false;
    const go = () => { if (done) return; done = true; removeEventListener("aimai-kb", onKb); requestAnimationFrame(() => turnToTop(true)); };
    const onKb = (e) => { if (!e.detail) setTimeout(go, 60); };
    if (kbOpen) { addEventListener("aimai-kb", onKb); setTimeout(go, 700); } else go();
  }
  paintSend(); renderList();
  let raf = 0, lastPaint = 0, firstAns = 0, finished = false;
  const elNow = () => (cur === c ? thread.querySelector(`.msg[data-id="${m.id}"]`) : null);
  const paint = () => {
    raf = 0; lastPaint = performance.now();
    if (finished) return;
    const e2 = elNow(); if (!e2) return;
    paintAI(e2, m, true);
  };
  const schedule = () => { if (!raf && !finished) raf = requestAnimationFrame(() => (performance.now() - lastPaint > 70 ? paint() : (raf = 0, setTimeout(schedule, 70)))); };
  const tick = setInterval(schedule, 1000);   // the seconds counter keeps moving while the model is silent
  try {
    const end = await apiStream({ op: "aimai-chat", msgs: historyFor(c, m), persona: S.persona, temp: S.temp, tools: S.tools !== false, web: S.web !== false, memory: S.memory !== false, chat: c.id, ...(S.tools !== false ? { files: sandboxFiles(c, m) } : {}) }, (o) => {
      if (o.r) m.think += o.r;
      if (o.retract) {   // the server took back an answer that claimed a schedule without making it; the corrected one follows
        const tl = m.tools || [], keep = tl.length ? tl[tl.length - 1].at || 0 : 0, ans = splitThink(m).ans;
        if (ans.length > keep) m.content = m.content.slice(0, m.content.length - (ans.length - keep));
      }
      if (o.tool) {
        const at = splitThink(m).ans.length, tl = (m.tools = m.tools || []), nm = String(o.tool.name || "run_code");
        if (WEB_TOOL[nm]) tl.push({ id: String(o.tool.id), name: nm, q: String(nm === "web_search" ? o.tool.query || "" : o.tool.url || "").slice(0, 2000), at, t0: Date.now() });
        else if (MEM_TOOL[nm]) tl.push({ id: String(o.tool.id), name: nm, q: String(nm === "remember" ? o.tool.fact || "" : o.tool.target || "").slice(0, 500), at, t0: Date.now() });
        else if (TASK_TOOL[nm]) tl.push({ id: String(o.tool.id), name: nm, q: String(nm === "schedule_task" ? o.tool.title || "" : o.tool.target || "").slice(0, 200), at, t0: Date.now() });
        else tl.push({ id: String(o.tool.id), lang: o.tool.lang === "javascript" ? "javascript" : "python", code: String(o.tool.code || ""), at, t0: Date.now() });
      }
      if (o.tool_out) { const tc = (m.tools || []).find((x) => x.id === String(o.tool_out.id)); if (tc && tc.name && WEB_TOOL[tc.name]) { tc.out = webOut(o.tool_out); tc.ms = o.tool_out.ms || Date.now() - tc.t0; } else if (tc && tc.name && MEM_TOOL[tc.name]) { tc.out = memOut(o.tool_out); tc.ms = o.tool_out.ms || Date.now() - tc.t0; memItems = null; } else if (tc && tc.name && TASK_TOOL[tc.name]) { tc.out = taskOut(o.tool_out); tc.ms = o.tool_out.ms || Date.now() - tc.t0; taskItems = null; } else if (tc) { const r = o.tool_out; tc.out = { stdout: String(r.stdout || ""), stderr: String(r.stderr || ""), error: r.error ? String(r.error) : "", timeout: !!r.timeout, images: (r.images || []).filter((x) => /^[A-Za-z0-9+/=]+$/.test(x)).slice(0, 4) }; tc.ms = r.ms || Date.now() - tc.t0; } }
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
  if (!m.err) setTimeout(() => runQueue(c), 350); else if (cur === c) paintQueue();   // after an error the queue waits
  await persist(c);
}

/* ---------- attachments: photos (shrunk to a JPEG here, read by a vision model) + text and code files ---------- */
const MAX_FILE = 400_000, MAX_FILES = 8, MAX_IMGS = 4, IMG_SIDE = 1536, IMG_CHARS = 900_000;
const isImg = (f) => /^image\//.test(f.type) || /\.(png|jpe?g|gif|webp|heic|heif|bmp|avif)$/i.test(f.name || "");
/** Any photo → a JPEG data URL, longest side <= IMG_SIDE, under ~650 KB (EXIF rotation is applied by the browser). */
async function shrinkImage(f) {
  const url = URL.createObjectURL(f);
  try {
    const im = new Image(); im.src = url; await im.decode();
    const w0 = im.naturalWidth, h0 = im.naturalHeight; if (!w0 || !h0) throw new Error("empty");
    const s = Math.min(1, IMG_SIDE / Math.max(w0, h0)), w = Math.max(1, Math.round(w0 * s)), h = Math.max(1, Math.round(h0 * s));
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    const g = cv.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h);
    let q = 0.86, d = cv.toDataURL("image/jpeg", q);
    while (d.length > IMG_CHARS && q > 0.5) { q -= 0.12; d = cv.toDataURL("image/jpeg", q); }
    if (!/^data:image\/jpeg;base64,/.test(d)) throw new Error("encode");
    const name = (f.name && !/^image\.(png|jpe?g)$/i.test(f.name) ? f.name.replace(/\.[a-z0-9]+$/i, "") : "photo-" + new Date().toTimeString().slice(0, 8).replace(/:/g, "")) + ".jpg";
    return { name, size: Math.round(d.length * 0.75), img: d, w, h };
  } finally { URL.revokeObjectURL(url); }
}
const BIN = /\.(png|jpe?g|gif|webp|heic|bmp|ico|tiff?|mp3|wav|ogg|m4a|mp4|mov|webm|zip|gz|7z|rar|doc|xls|ppt|exe|dll|so|dylib|wasm|woff2?|ttf|otf)$/i;

/* ---------- documents: PDF / Word / Excel / PowerPoint / OpenDocument → plain text, here in the page ---------- */
const DOC = /\.(pdf|docx|xlsx|xlsm|pptx|odt|ods|odp)$/i, MAX_DOC = 30_000_000, DOC_CHARS = 100_000;
/** The files of a zip (Office files are zips): name → () => Promise<Uint8Array>. Stored or deflate only (that is all Office uses). */
function unzip(buf) {
  const b = new Uint8Array(buf), dv = new DataView(buf);
  let e = b.length - 22;
  while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error("not a zip");
  const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true);
  const out = new Map(), dec = new TextDecoder();
  for (let i = 0; i < n && dv.getUint32(p, true) === 0x02014b50; i++) {
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    const name = dec.decode(b.subarray(p + 46, p + 46 + nl));
    out.set(name, async () => {
      const start = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true), raw = b.subarray(start, start + csize);
      if (method === 0) return raw;
      if (method !== 8) throw new Error("zip method " + method);
      return new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
    });
    p += 46 + nl + xl + cl;
  }
  return out;
}
async function zxml(z, name) { const f = z.get(name); return f ? new DOMParser().parseFromString(new TextDecoder().decode(await f()), "application/xml") : null; }
const byNum = (a, b) => (+(a.match(/(\d+)\.xml$/) || [0, 0])[1]) - (+(b.match(/(\d+)\.xml$/) || [0, 0])[1]);
const lname = (el) => el.localName;
/** Word-like text: paragraphs on their own lines, tabs and breaks kept, tables as "a | b | c" rows. */
function wordText(node) {
  const lines = [];
  const para = (p) => { let t = ""; p.querySelectorAll("*").forEach((x) => { const n = lname(x); if (n === "t" && x.namespaceURI?.includes("wordprocessingml")) t += x.textContent; else if (n === "tab") t += "\t"; else if (n === "br" || n === "cr") t += "\n"; }); return t; };
  const walk = (el) => {
    for (const c of el.children) {
      const n = lname(c);
      if (n === "p") lines.push(para(c));
      else if (n === "tbl") { for (const tr of c.children) if (lname(tr) === "tr") lines.push([...tr.children].filter((x) => lname(x) === "tc").map((tc) => [...tc.children].filter((x) => lname(x) === "p").map(para).join(" ").trim()).join(" | ")); lines.push(""); }
      else walk(c);
    }
  };
  walk(node);
  return lines.join("\n");
}
const colNum = (ref) => { let n = 0; for (const ch of (ref.match(/^[A-Z]+/) || [""])[0]) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
const csvCell = (v) => (/[",\n\t]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
async function officeText(z, ext) {
  if (ext === "docx") {
    const parts = ["word/document.xml", ...[...z.keys()].filter((k) => /^word\/(footnotes|endnotes)\.xml$/.test(k))];
    const out = [];
    for (const k of parts) { const d = await zxml(z, k); if (d) out.push(wordText(d.documentElement)); }
    return out.join("\n\n");
  }
  if (ext === "xlsx" || ext === "xlsm") {
    const ss = await zxml(z, "xl/sharedStrings.xml"), shared = ss ? [...ss.getElementsByTagNameNS("*", "si")].map((si) => [...si.getElementsByTagNameNS("*", "t")].map((t) => t.textContent).join("")) : [];
    const wb = await zxml(z, "xl/workbook.xml"), rels = await zxml(z, "xl/_rels/workbook.xml.rels"), target = {};
    if (rels) for (const r of rels.getElementsByTagNameNS("*", "Relationship")) target[r.getAttribute("Id")] = r.getAttribute("Target");
    let sheets = wb ? [...wb.getElementsByTagNameNS("*", "sheet")].map((sh) => { const t = target[sh.getAttribute("r:id") || sh.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id")] || ""; return { name: sh.getAttribute("name"), path: t.startsWith("/") ? t.slice(1) : "xl/" + t.replace(/^\.\//, "") }; }) : [];
    if (!sheets.length) sheets = [...z.keys()].filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/.test(k)).sort(byNum).map((k, i) => ({ name: "Sheet" + (i + 1), path: k }));
    const out = [];
    for (const sh of sheets) {
      const d = await zxml(z, sh.path); if (!d) continue;
      const rows = [];
      for (const row of d.getElementsByTagNameNS("*", "row")) {
        const cells = [];
        let i = 0;
        for (const c of row.getElementsByTagNameNS("*", "c")) {
          const r = c.getAttribute("r"); if (r) i = colNum(r);
          const ty = c.getAttribute("t"), v = c.getElementsByTagNameNS("*", "v")[0]?.textContent ?? "";
          cells[i++] = ty === "s" ? shared[+v] ?? "" : ty === "inlineStr" ? [...c.getElementsByTagNameNS("*", "t")].map((t) => t.textContent).join("") : ty === "b" ? (v === "1" ? "TRUE" : "FALSE") : v;
        }
        if (cells.some((x) => x !== undefined && x !== "")) rows.push(Array.from(cells, (x) => csvCell(x ?? "")).join(","));
      }
      out.push(`## Sheet: ${sh.name}\n${rows.join("\n")}`);
    }
    return out.join("\n\n");
  }
  if (ext === "pptx") {
    const slides = [...z.keys()].filter((k) => /^ppt\/slides\/slide\d+\.xml$/.test(k)).sort(byNum), out = [];
    for (let i = 0; i < slides.length; i++) {
      const d = await zxml(z, slides[i]), txt = d ? [...d.getElementsByTagNameNS("*", "p")].filter((p) => p.namespaceURI?.includes("drawingml")).map((p) => [...p.getElementsByTagNameNS("*", "t")].map((t) => t.textContent).join("")).filter((x) => x.trim()) : [];
      const nd = await zxml(z, slides[i].replace("slides/slide", "notesSlides/notesSlide")), notes = nd ? [...nd.getElementsByTagNameNS("*", "t")].map((t) => t.textContent).join(" ").replace(/\s+/g, " ").trim() : "";
      out.push(`## Slide ${i + 1}\n${txt.join("\n")}${notes ? `\n(Notes: ${notes})` : ""}`);
    }
    return out.join("\n\n");
  }
  // OpenDocument (odt / ods / odp): content.xml
  const d = await zxml(z, "content.xml"); if (!d) throw new Error("no content");
  const out = [];
  const walk = (el) => { for (const c of el.children) { const n = lname(c); if (n === "h" || n === "p") out.push(c.textContent); else if (n === "table-row") out.push([...c.children].filter((x) => lname(x) === "table-cell").map((x) => csvCell(x.textContent)).join(",").replace(/,+$/, "")); else if (n === "table") { out.push(`## ${c.getAttribute("table:name") || "Table"}`); walk(c); out.push(""); } else if (n === "page") { out.push(`## ${c.getAttribute("draw:name") || "Slide"}`); walk(c); } else walk(c); } };
  walk(d.documentElement);
  return out.filter((x, i, a) => x !== "" || a[i - 1] !== "").join("\n");
}
let pdfjs = null;
async function pdfText(buf) {
  if (!pdfjs) { pdfjs = await import("./vendor/pdfjs/pdf.min.mjs"); pdfjs.GlobalWorkerOptions.workerSrc = new URL("vendor/pdfjs/pdf.worker.min.mjs", location.href).href; }
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }).promise, out = [];
  let chars = 0;
  for (let i = 1; i <= doc.numPages && chars < DOC_CHARS * 1.2; i++) {
    const tc = await (await doc.getPage(i)).getTextContent();
    let t = "";
    for (const it of tc.items) t += (it.str || "") + (it.hasEOL ? "\n" : "");
    t = t.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
    out.push(`--- page ${i} ---\n${t}`); chars += t.length;
  }
  const pages = doc.numPages; doc.destroy();
  const text = out.join("\n\n");
  if (!text.replace(/--- page \d+ ---/g, "").trim()) throw new Error("scanned");
  return { text, pages };
}
/** A document file → {name, size, text, doc}; text cut to DOC_CHARS with a note the model can see. */
async function readDoc(f) {
  const ext = extOf(f.name).toLowerCase(), buf = await f.arrayBuffer();
  let text, pages = 0;
  if (ext === "pdf") ({ text, pages } = await pdfText(buf));
  else text = await officeText(unzip(buf), ext);
  text = text.replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (!text) throw new Error("empty");
  const full = text.length;
  if (full > DOC_CHARS) text = text.slice(0, DOC_CHARS) + `\n\n[… document cut here: the first ${DOC_CHARS.toLocaleString("en")} of ${full.toLocaleString("en")} characters are shown]`;
  return { name: f.name, size: f.size, text, doc: ext, pages, cut: full > DOC_CHARS };
}
let docsReading = 0;   // documents still being read: their chips show a spinner and send waits
function busyAtt(d) { docsReading = Math.max(0, docsReading + d); paintAtts(); }
function paintAtts() {
  const box = $("atts");
  box.hidden = !atts.length && !docsReading;
  box.innerHTML = atts.map((f, i) => fileChip(f, true, i)).join("") +
    (docsReading ? `<span class="fchip reading" role="status"><span class="fic"><i class="spin"></i></span><span class="fn"><b>${t("reading")}</b></span></span>` : "");
  paintSend();
}
$("atts").addEventListener("click", (e) => { const b = e.target.closest("[data-rm]"); if (b) { atts.splice(+b.dataset.rm, 1); paintAtts(); input.focus(); } });
$("attachBtn").onclick = () => { $("fileIn").value = ""; $("fileIn").click(); };
$("fileIn").addEventListener("change", () => addFiles([...$("fileIn").files]));
async function addFiles(list) {
  const skipped = [];
  for (const f of list) {
    if (atts.length >= MAX_FILES) { toast(t("maxFiles", MAX_FILES)); break; }
    if (isImg(f)) {
      if (atts.filter((a) => a.img).length >= MAX_IMGS) { skipped.push("maximg"); continue; }
      try { atts.push(await shrinkImage(f)); } catch (e) { skipped.push("img"); }
      continue;
    }
    if (DOC.test(f.name || "")) {
      if (f.size > MAX_DOC) { skipped.push("bigdoc"); continue; }
      busyAtt(+1);
      try { const d = await readDoc(f); atts.push(d); if (d.cut) skipped.push("cut"); }
      catch (e) { console.warn("doc", f.name, e); skipped.push(String(e?.message) === "scanned" ? "scanned" : "doc"); }
      finally { busyAtt(-1); }
      continue;
    }
    if (BIN.test(f.name)) { skipped.push("bin"); continue; }
    if (f.size > MAX_FILE) { skipped.push("big"); continue; }
    let text = "";
    try { text = await f.text(); } catch (e) { skipped.push("bin"); continue; }
    if (/\u0000/.test(text.slice(0, 8000))) { skipped.push("bin"); continue; }
    atts.push({ name: f.name || "file.txt", size: f.size, text });
  }
  paintAtts();
  if (skipped.includes("img")) toast(t("imgBad"));
  else if (skipped.includes("maximg")) toast(t("maxImgs", MAX_IMGS));
  else if (skipped.includes("scanned")) toast(t("docScanned"));
  else if (skipped.includes("doc")) toast(t("docBad"));
  else if (skipped.includes("bigdoc")) toast(t("docBig"));
  else if (skipped.includes("cut")) toast(t("docCut", DOC_CHARS.toLocaleString()));
  else if (skipped.includes("big")) toast(t("tooBig"));
  else if (skipped.includes("bin")) toast(t("textOnly"));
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
  if (c.pinned) return t("pinned");
  const ts = Date.parse(c.updated_at) || 0, d0 = new Date(); d0.setHours(0, 0, 0, 0);
  const today = d0.getTime();
  if (ts >= today) return t("today");
  if (ts >= today - DAY) return t("yesterday");
  if (ts >= today - 7 * DAY) return t("d7");
  if (ts >= today - 30 * DAY) return t("d30");
  return t("older");
}
function renderList() {
  const q = $("searchIn").value.trim().toLowerCase();
  let list = [...chats.values()].filter((c) => c.messages === null || c.messages.length);
  if (q) list = list.filter((c) => (c.title || "").toLowerCase().includes(q) || (c.messages || []).some((m) => (m.content || "").toLowerCase().includes(q)));
  list.sort((a, b) => (b.pinned - a.pinned) || (Date.parse(b.updated_at) - Date.parse(a.updated_at)));
  const box = $("clist");
  if (!list.length) { box.innerHTML = `<div class="cempty">${q ? t("noResults") : t("emptyList")}</div>`; return; }
  let html = "", g = "";
  for (const c of list) {
    const gg = groupOf(c);
    if (gg !== g) { if (g) html += "</div>"; html += `<div class="cgroup"><div class="cgh">${gg}</div>`; g = gg; }
    const live = busy && busy.chat === c;
    html += `<div class="citem" data-id="${esc(c.id)}" aria-current="${cur === c}"><button class="cbtn" type="button">${c.pinned ? `<svg viewBox="0 0 24 24" class="pin"><path d="M9 4h6l-1 6 4 3v2H6v-2l4-3zM12 15v6"/></svg>` : ""}<span class="ctext">${esc(c.title || t("newChat"))}</span>${live ? '<i class="busy-dot"></i>' : ""}</button><button class="cmore" type="button" aria-label="${t("options")}" aria-expanded="false">${IC.more}</button></div>`;
  }
  box.innerHTML = html + "</div>";
}
$("searchIn").addEventListener("input", renderList);
$("searchIn").addEventListener("keydown", (e) => { if (e.key === "Escape" && $("searchIn").value) { e.stopPropagation(); $("searchIn").value = ""; renderList(); } else if (e.key === "Enter") { const f = $("clist").querySelector(".citem"); if (f) openChat(chats.get(f.dataset.id)); } });
$("clist").addEventListener("click", (e) => {
  const it = e.target.closest(".citem"); if (!it) return;
  const c = chats.get(it.dataset.id); if (!c) return;
  if (e.target.closest(".cmore")) { chatMenu(c, e.target.closest(".cmore")); return; }
  openChat(c);
});
$("clist").addEventListener("dblclick", (e) => { const it = e.target.closest(".citem"); if (it && !coarse.matches) renameChat(chats.get(it.dataset.id)); });
function closeMenus() {
  const m = $("cmenu"); if (!m.hidden) { m.hidden = true; document.querySelectorAll('.cmore[aria-expanded="true"], #micDd[aria-expanded="true"]').forEach((b) => b.setAttribute("aria-expanded", "false")); dropLayer("menu"); }
  if (!$("modelPop").hidden) { $("modelPop").hidden = true; $("modelBtn").setAttribute("aria-expanded", "false"); dropLayer("pop"); }
}
function chatMenu(c, btn) {
  closeMenus();
  const m = $("cmenu");
  m.innerHTML = `<button type="button" data-m="rename">${IC.pen}${t("rename")}</button><button type="button" data-m="pin">${IC.pin}${c.pinned ? t("unpin") : t("pin")}</button><button type="button" data-m="del" class="warn">${IC.trash}${t("delete")}</button>`;
  m.hidden = false; btn.setAttribute("aria-expanded", "true");
  const r = btn.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight;
  const rtl = root.dir === "rtl";
  m.style.top = Math.min(r.bottom + 4, innerHeight - h - 8) + "px";
  m.style.left = Math.max(8, Math.min(rtl ? r.left : r.right - w, innerWidth - w - 8)) + "px";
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
  if (!$("cmenu").hidden && !e.target.closest("#cmenu, .cmore, #micDd")) closeMenus();
  if (!$("modelPop").hidden && !e.target.closest("#modelPop, #modelBtn")) closeMenus();
});
async function renameChat(c) {
  if (!c) return;
  const nt = await askText(t("renameQ"), c.title || "");
  if (nt === null || !nt || nt === c.title) return;
  c.title = nt.slice(0, 120); renderList(); if (cur === c) renderThread();
  await Store.put(c);
  apiJson({ op: "aimai-rename", id: c.id, title: c.title }).catch(() => { c.dirty = true; Store.put(c); });
}
async function pinChat(c) {
  c.pinned = !c.pinned; renderList(); await Store.put(c);
  apiJson({ op: "aimai-pin", id: c.id, pinned: c.pinned }).catch(() => { c.dirty = true; Store.put(c); });
}
async function deleteChat(c, quiet) {
  if (!quiet && !(await confirmBox(t("deleteQ", c.title || t("newChat")), t("delete"), true))) return false;
  if (busy && busy.chat === c) stopNow();
  if (c.synced || !c.dirty) {
    try { await apiJson({ op: "aimai-delete", id: c.id }); } catch (e) { if (e.code !== 404) { toast(t("delFail")); return false; } }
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
      if (c.messages === null) { thread.innerHTML = `<div class="ecard off" style="margin-top:18vh"><div><b>${t("loadFailT")}</b><br>${t("loadFailS")}</div></div>`; return; }
    }
    if (cur === c) { renderThread(); toBottom(); }
  }
  if (!coarse.matches) input.focus({ preventScroll: true });
}
function newChat() {
  cur = null; setHash(); atts = []; paintAtts();
  closeDrawer(); renderThread(); renderList();
  $("sugg").scrollLeft = 0;
  if (!coarse.matches) input.focus();
}
["newChat", "newChat2", "newChat3", "brandBtn"].forEach((id) => { $(id).onclick = newChat; });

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
  let txt = { online: t("online"), slow: t("slow"), offline: t("offline"), checking: t("checking") }[st] || st;
  if (st === "slow" && lastStatus.why === "loading") txt = t("loadingS");
  if (st === "slow" && lastStatus.why === "busy") txt = t("busyS");
  for (const [p, tx] of [["pill", "pillTxt"], ["pill2", "pill2Txt"]]) { $(p).dataset.state = st; $(tx).textContent = txt; }
  $("modelBtn").setAttribute("aria-label", "AIM AI · " + txt);
  $("popName").textContent = lastStatus.name || "Qwen3.5-9B · fine-tune";
  $("popMs").textContent = lastStatus.ms != null && st !== "offline" ? lastStatus.ms + " ms" : "—";
  $("popSpeed").textContent = lastSpeed ? lastSpeed.toFixed(1) + " " + t("tokS") : "—";
  $("popNote").textContent = lastStatus.noServer ? t("noServer") :
    st === "offline" ? t("offNote") :
    st === "slow" ? (lastStatus.why === "loading" ? t("loadingNote") : lastStatus.why === "busy" ? t("busyNote") : t("slowNote")) : "";
}
function placePop() {
  const p = $("modelPop"), tr = $("top").getBoundingClientRect(), br = $("modelBtn").getBoundingClientRect(), pw = p.offsetWidth;
  let x = narrow.matches ? br.left + br.width / 2 - pw / 2 : root.dir === "rtl" ? br.right - pw : br.left;
  p.style.left = Math.round(Math.max(8, Math.min(x - tr.left, tr.width - pw - 8))) + "px";
}
$("modelBtn").onclick = () => {
  const p = $("modelPop");
  if (!p.hidden) { closeMenus(); return; }
  closeMenus();
  p.hidden = false; $("modelBtn").setAttribute("aria-expanded", "true");
  paintPop(); placePop();
  pushLayer("pop", () => { p.hidden = true; $("modelBtn").setAttribute("aria-expanded", "false"); });
};
$("popRecheck").onclick = () => { lastStatus = { ...lastStatus, state: "checking" }; paintPop(); checkModel(); };
document.addEventListener("visibilitychange", () => { if (!document.hidden) { checkModel(); syncList(); } });
addEventListener("online", () => { checkModel(); syncList(); });

/* ======================================================================================================
   sidebar (desktop) / push drawer that follows the finger (phone)
   ====================================================================================================== */
function openDrawer() { if (app.classList.contains("drawer")) return; app.classList.add("drawer"); pushLayer("drawer", () => app.classList.remove("drawer")); }
function closeDrawer() { if (!app.classList.contains("drawer")) return; app.classList.remove("drawer"); dropLayer("drawer"); }
function paintSide() { app.classList.toggle("side-hidden", !narrow.matches && !!S.sideHidden); }
function toggleSide(show) {
  if (narrow.matches) { if (show ?? !app.classList.contains("drawer")) openDrawer(); else closeDrawer(); }
  else { S.sideHidden = !(show ?? !!S.sideHidden); paintSide(); }
}
$("sideOpen").onclick = () => toggleSide(true);
$("sideClose").onclick = () => toggleSide(false);
$("scrim").onclick = closeDrawer;
narrow.addEventListener?.("change", () => { closeDrawer(); paintSide(); });
paintSide();
(function swipe() {
  let x0 = null, y0 = 0, w = 1, from = 0, drag = false, p = 0, lastX = 0, lastT = 0, vx = 0;
  const dir = () => (root.dir === "rtl" ? -1 : 1);
  const blocked = (el) => el.closest(".code pre, .tablewrap, .katex-display, .sugg, .modal, .dlg, .cmenu, .pop, .fview, textarea, input");
  addEventListener("touchstart", (e) => {
    if (!narrow.matches || e.touches.length !== 1 || blocked(e.target) || layers.some((l) => l.name !== "drawer")) return;
    const tt = e.touches[0]; x0 = lastX = tt.clientX; y0 = tt.clientY; lastT = e.timeStamp; vx = 0; drag = false;
    from = app.classList.contains("drawer") ? 1 : 0; w = $("side").offsetWidth || 300;
  }, { passive: true });
  addEventListener("touchmove", (e) => {
    if (x0 === null) return;
    const tt = e.touches[0], dx = (tt.clientX - x0) * dir(), dy = tt.clientY - y0;
    if (!drag) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { x0 = null; return; }
      if (Math.abs(dx) < 10) return;
      if ((from === 0 && dx < 0) || (from === 1 && dx > 0)) { x0 = null; return; }
      drag = true; app.classList.add("dragging");
    }
    p = Math.max(0, Math.min(1, from + dx / w));
    app.style.setProperty("--p", p.toFixed(4));
    const dt = Math.max(1, e.timeStamp - lastT); vx = ((tt.clientX - lastX) * dir()) / dt; lastX = tt.clientX; lastT = e.timeStamp;
  }, { passive: true });
  const end = () => {
    if (x0 === null) return; x0 = null;
    if (!drag) return;
    drag = false;
    const open = Math.abs(vx) > 0.45 ? vx > 0 : p > 0.5;
    app.classList.remove("dragging"); app.style.removeProperty("--p");
    if (open) openDrawer(); else closeDrawer();
  };
  addEventListener("touchend", end, { passive: true });
  addEventListener("touchcancel", end, { passive: true });
})();

/* ======================================================================================================
   settings + account
   ====================================================================================================== */
function paintAccount() {
  const em = Auth.email();
  $("acctName").textContent = em || t("notSignedIn");
  $("acctSub").textContent = em ? t("settings") : t("signInAim");
  $("avatar").textContent = em ? em[0].toUpperCase() : "?";
  $("acctTxt").innerHTML = em ? `${t("signedInAs")} <bdi dir="ltr">${esc(em)}</bdi>` : t("notSignedIn");
  $("acctBtn").textContent = em ? t("signOut") : t("signIn");
}
function paintSettings() {
  paintAccount(); applyFont();
  $("thinkOpen").checked = !!S.thinkOpen; $("enterSend").checked = !!S.enterSend; $("runCode").checked = S.tools !== false; $("webSearch").checked = S.web !== false;
  $("memUse").checked = S.memory !== false; paintMemCount();
  if (!memItems && Auth.email()) loadMem().then(paintMemCount).catch(() => {});
  paintTaskCount(); if (!taskItems && Auth.email()) loadTasks().then(paintTaskCount).catch(() => {});
  $("persona").value = S.persona || ""; $("temp").value = S.temp;
  $("verTxt").textContent = "AIM AI " + VERSION;
  $("hintKey").hidden = !S.enterSend;
}
function openSettings(scrollTo) {
  closeDrawer(); paintSettings(); openModal("setModal");
  if (scrollTo) setTimeout(() => $(scrollTo).scrollIntoView({ block: "start", behavior: reduceMotion ? "auto" : "smooth" }), 120);
}
$("acctRow").onclick = () => { closeDrawer(); if (Auth.email()) openSettings(); else needSignIn(); };
$("fontMinus").onclick = () => { S.font = Math.max(13, S.font - 1); applyFont(); };
$("fontPlus").onclick = () => { S.font = Math.min(22, S.font + 1); applyFont(); };
$("thinkOpen").onchange = (e) => { S.thinkOpen = e.target.checked; };
$("runCode").onchange = (e) => { S.tools = e.target.checked; };
$("webSearch").onchange = (e) => { S.web = e.target.checked; };
$("enterSend").onchange = (e) => { S.enterSend = e.target.checked; $("hintKey").hidden = !S.enterSend; };
$("persona").addEventListener("input", (e) => { S.persona = e.target.value.slice(0, 4000); });
$("personaChips").onclick = (e) => { const b = e.target.closest("[data-p]"); if (!b) return; const p = $("persona"); p.value = (p.value.trim() ? p.value.trim() + "\n" : "") + b.dataset.p; S.persona = p.value; };
$("temp").addEventListener("input", (e) => { S.temp = Number(e.target.value); });
$("acctBtn").onclick = async () => {
  if (Auth.email()) {
    if (!(await confirmBox(t("signOutQ"), t("signOut"), true))) return;
    Auth.write(null); paintAccount();
  } else { closeModal("setModal"); needSignIn(); }
};
$("wipeBtn").onclick = async () => {
  const all = [...chats.values()];
  if (!all.length) { toast(t("noChats")); return; }
  if (!(await confirmBox(t("wipeQ", all.length), t("deleteAllBtn"), true))) return;
  let fail = 0;
  for (const c of all) if (!(await deleteChat(c, true))) fail++;
  toast(fail ? t("wipeFail", fail) : t("wiped"));
};
/* ---------- Settings → Tasks (0.5.0): reminders and repeating tasks (server table aimai_tasks, run by the Mac every minute) ---------- */
let taskItems = null, taskEditing = null;   // taskEditing: null = form closed, {} = new, a task = editing it
async function loadTasks() { const j = await apiJson({ op: "aimai-task-list" }); taskItems = Array.isArray(j.items) ? j.items : []; return taskItems; }
function paintTaskCount() { $("taskCount").textContent = taskItems ? t("taskN", taskItems.filter((x) => x.enabled).length) : ""; }
function paintTasks(err) {
  const box = $("taskList");
  if (err) { box.innerHTML = `<div class="memempty bad">${esc(t("taskFail"))}</div>`; return; }
  if (!taskItems) { box.innerHTML = `<div class="memempty"><span class="shimmer">${esc(t("memLoading"))}</span></div>`; return; }
  if (!taskItems.length) { box.innerHTML = `<div class="memempty">${esc(t("taskEmpty"))}</div>`; return; }
  const order = [...taskItems].sort((a, b) => (b.enabled - a.enabled) || (Date.parse(a.next_run || 0) - Date.parse(b.next_run || 0)) || (Date.parse(b.created_at) - Date.parse(a.created_at)));
  box.innerHTML = order.map((x) => {
    const st = x.enabled && x.next_run ? `${esc(t("taskNext"))}: ${esc(taskWhen(x.next_run))}` : esc(x.sched && x.sched.type === "once" && x.runs ? t("taskFinished") : t("taskPaused"));
    const last = x.last_run ? ` · ${esc(t("taskLast"))}: ${esc(taskWhen(x.last_run))} ${esc(x.last_status === "error" ? t("taskLastErr") : t("taskLastOk"))}` : "";
    return `<div class="mitem titem${x.enabled ? "" : " off"}" data-id="${esc(x.id)}"><span class="tki">${x.kind === "task" ? IC.clock : IC.bell}</span><div class="mt" dir="auto"><p>${esc(x.title || x.text)}</p><small class="tsw">${esc(schedWords(x.sched))}</small><small${x.last_status === "error" ? ' class="bad"' : ""}>${st}${last}</small></div>
<input type="checkbox" class="sw" data-m="on"${x.enabled ? " checked" : ""} aria-label="${esc(t("taskOnOff"))}"><button class="ib sm" type="button" data-m="run" aria-label="${esc(t("taskRunNow"))}" title="${esc(t("taskRunNow"))}">${IC.play}</button><button class="ib sm" type="button" data-m="edit" aria-label="${esc(t("edit"))}" title="${esc(t("edit"))}">${IC.pen}</button><button class="ib sm" type="button" data-m="del" aria-label="${esc(t("delete"))}" title="${esc(t("delete"))}">${IC.trash}</button></div>`;
  }).join("");
}
const localYmd = (d) => { const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: TASK_TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d).map((x) => [x.type, x.value])); return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` }; };
let tfKind = "reminder", tfDays = [0, 1, 2, 3, 4];
/** Opens the form for a new task ({}), or to edit one. */
function openTaskForm(x) {
  taskEditing = x || {};
  const sc = (x && x.sched) || {}, nowL = localYmd(new Date(Date.now() + 3_600_000));
  tfKind = x && x.kind === "task" ? "task" : "reminder";
  $("tfTitle").value = (x && x.title) || ""; $("tfText").value = (x && x.text) || "";
  $("tfRepeat").value = sc.type === "weekly" ? (sc.days.join() === "0,1,2,3,4" ? "weekdays" : "weekly") : sc.type || "once";
  tfDays = sc.type === "weekly" ? sc.days.map(Number) : [0, 1, 2, 3, 4];
  $("tfDate").value = sc.type === "once" ? String(sc.at).split("T")[0] : nowL.date;
  $("tfTime").value = sc.time || (sc.type === "once" ? String(sc.at).split("T")[1] : "") || nowL.time.slice(0, 2) + ":00";
  $("tfDay").value = sc.day || 1;
  paintTaskForm(); $("taskForm").hidden = false; $("taskNew").hidden = true;
  setTimeout(() => { (x && x.id ? $("tfTitle") : $("tfText")).focus({ preventScroll: true }); $("taskForm").scrollIntoView({ block: "nearest", behavior: "smooth" }); }, 40);
}
function closeTaskForm() { taskEditing = null; $("taskForm").hidden = true; $("taskNew").hidden = false; }
function paintTaskForm() {
  $("taskNew").innerHTML = `${IC.plus || ""}<span>${esc(t("taskNew"))}</span>`;
  document.querySelectorAll("#taskKind button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === tfKind)));
  $("tfText").placeholder = t(tfKind === "task" ? "taskTextPhT" : "taskTextPhR");
  const rp = $("tfRepeat").value;
  $("tfDays").hidden = rp !== "weekly"; $("tfDateRow").hidden = rp !== "once"; $("tfDayRow").hidden = rp !== "monthly";
  $("tfDays").innerHTML = t("dayShort").map((d, i) => `<button type="button" data-d="${i}" aria-pressed="${tfDays.includes(i)}">${esc(d)}</button>`).join("");
}
function taskFormSched() {
  const rp = $("tfRepeat").value, time = $("tfTime").value;
  if (!/^\d{2}:\d{2}$/.test(time)) return null;
  if (rp === "once") return /^\d{4}-\d{2}-\d{2}$/.test($("tfDate").value) ? { type: "once", at: $("tfDate").value + "T" + time } : null;
  if (rp === "daily") return { type: "daily", time };
  if (rp === "weekdays") return { type: "weekly", days: [0, 1, 2, 3, 4], time };
  if (rp === "weekly") return tfDays.length ? { type: "weekly", days: [...tfDays].sort((a, b) => a - b), time } : null;
  const d = Math.round(Number($("tfDay").value)); return d >= 1 && d <= 31 ? { type: "monthly", day: d, time } : null;
}
const taskErr = (err) => toast(err && err.message === "past" ? t("taskPast") : err && err.message === "full" ? t("taskFull") : err && err.message === "bad schedule" ? t("taskBadSched") : t("taskFail"));
async function saveTask(x) {
  const j = await apiJson({ op: "aimai-task-save", task: x });
  if (j.item) { const i = (taskItems || []).findIndex((y) => y.id === j.item.id); if (!taskItems) taskItems = [j.item]; else if (i >= 0) taskItems[i] = j.item; else taskItems.push(j.item); }
  return j.item;
}
async function openTasks() {
  closeTaskForm(); paintTaskForm();
  openModal("taskModal"); paintTasks();
  try { await loadTasks(); paintTasks(); } catch (e) { paintTasks(true); }
  paintTaskCount();
}
$("taskOpen").onclick = () => openTasks();
$("taskNew").onclick = () => openTaskForm({});
$("tfCancel").onclick = () => closeTaskForm();
$("taskKind").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; tfKind = b.dataset.v; paintTaskForm(); };
$("tfRepeat").onchange = () => paintTaskForm();
$("tfDays").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; const d = +b.dataset.d; tfDays = tfDays.includes(d) ? tfDays.filter((x) => x !== d) : [...tfDays, d]; paintTaskForm(); };
$("taskForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = $("tfText").value.trim(), sched = taskFormSched();
  if (!text) { toast(t("taskNeedText")); $("tfText").focus(); return; }
  if (!sched) { toast(t("taskBadSched")); return; }
  const b = $("tfSave"); b.disabled = true;
  try {
    await saveTask({ ...(taskEditing && taskEditing.id ? { id: taskEditing.id } : {}), title: $("tfTitle").value.trim(), kind: tfKind, text, sched, enabled: true });
    closeTaskForm(); paintTasks(); paintTaskCount(); toast(t("taskSavedToast"));
  } catch (err) { taskErr(err); }
  b.disabled = false;
});
$("taskList").addEventListener("change", async (e) => {
  const sw = e.target.closest("input[data-m=on]"); if (!sw) return;
  const id = sw.closest(".titem").dataset.id, x = (taskItems || []).find((y) => y.id === id); if (!x) return;
  try { await saveTask({ id, title: x.title, kind: x.kind, text: x.text, sched: x.sched, enabled: sw.checked }); } catch (err) { taskErr(err); }
  paintTasks(); paintTaskCount();
});
$("taskList").onclick = async (e) => {
  const btn = e.target.closest("button[data-m]"); if (!btn) return;
  const id = btn.closest(".titem").dataset.id, x = (taskItems || []).find((y) => y.id === id); if (!x) return;
  try {
    if (btn.dataset.m === "edit") return openTaskForm(x);
    if (btn.dataset.m === "run") { const j = await apiJson({ op: "aimai-task-run", id }); if (j.item) Object.assign(x, j.item); toast(t("taskRunToast"), 3600); }
    if (btn.dataset.m === "del") {
      if (!(await confirmBox(t("taskDelQ") + "\n\n" + (x.title || x.text), t("delete"), true))) return;
      await apiJson({ op: "aimai-task-delete", id }); taskItems = taskItems.filter((y) => y.id !== id);
      if (taskEditing && taskEditing.id === id) closeTaskForm();
    }
  } catch (err) { toast(t("taskFail")); }
  paintTasks(); paintTaskCount();
};
/* ---------- Settings → Memory (0.4.0): the facts the model keeps (server table aimai_memory) ---------- */
let memItems = null;   // null = not loaded (or changed by the model since)
async function loadMem() { const j = await apiJson({ op: "aimai-mem-list" }); memItems = Array.isArray(j.items) ? j.items : []; return memItems; }
function paintMemCount() { $("memCount").textContent = memItems ? t("memN", memItems.length) : ""; }
const memDate = (s) => { try { return new Date(s).toLocaleDateString(LANG === "he" ? "he-IL" : "en-GB", { day: "numeric", month: "short", year: "numeric" }); } catch (e) { return ""; } };
function paintMem(err) {
  const box = $("memList");
  $("memWipe").hidden = !memItems || !memItems.length;
  if (err) { box.innerHTML = `<div class="memempty bad">${esc(t("memFail"))}</div>`; return; }
  if (!memItems) { box.innerHTML = `<div class="memempty"><span class="shimmer">${esc(t("memLoading"))}</span></div>`; return; }
  if (!memItems.length) { box.innerHTML = `<div class="memempty">${esc(t("memEmpty"))}</div>`; return; }
  // newest first, like ChatGPT's list
  box.innerHTML = [...memItems].reverse().map((x) => `<div class="mitem" data-id="${esc(x.id)}"><div class="mt" dir="auto"><p>${esc(x.text)}</p><small>${esc(memDate(x.updated_at || x.created_at))}</small></div><button class="ib sm" type="button" data-m="edit" aria-label="${esc(t("edit"))}" title="${esc(t("edit"))}">${IC.pen}</button><button class="ib sm" type="button" data-m="del" aria-label="${esc(t("delete"))}" title="${esc(t("delete"))}">${IC.trash}</button></div>`).join("");
}
async function openMemory() {
  closeMenus();
  if (!Auth.email()) { needSignIn(); return; }
  openModal("memModal"); paintMem();
  try { await loadMem(); paintMem(); } catch (e) { paintMem(true); }
  paintMemCount();
}
$("memUse").onchange = (e) => { S.memory = e.target.checked; };
$("memOpen").onclick = () => openMemory();
$("memForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const inp = $("memIn"), text = inp.value.replace(/\s+/g, " ").trim().slice(0, 500);
  if (!text) { inp.focus(); return; }
  const b = $("memAddBtn"); b.disabled = true;
  try {
    const j = await apiJson({ op: "aimai-mem-save", text });
    if (memItems && j.item) memItems.push(j.item); else await loadMem();
    inp.value = ""; paintMem(); paintMemCount(); toast(t("memAddedToast"));
  } catch (err) { toast(err && err.message === "full" ? t("memFull") : t("memFail")); }
  b.disabled = false;
});
$("memList").onclick = async (e) => {
  const btn = e.target.closest("[data-m]"); if (!btn) return;
  const id = btn.closest(".mitem").dataset.id, x = (memItems || []).find((y) => y.id === id); if (!x) return;
  try {
    if (btn.dataset.m === "edit") {
      const text = await askText(t("memEditQ"), x.text); if (!text || text === x.text) return;
      const j = await apiJson({ op: "aimai-mem-save", id, text: text.slice(0, 500) });
      Object.assign(x, j.item || { text });
    } else {
      if (!(await confirmBox(t("memDelQ") + "\n\n" + x.text, t("delete"), true))) return;
      await apiJson({ op: "aimai-mem-delete", id });
      memItems = memItems.filter((y) => y.id !== id);
    }
  } catch (err) { toast(t("memFail")); }
  paintMem(); paintMemCount();
};
$("memWipe").onclick = async () => {
  if (!memItems || !memItems.length) return;
  if (!(await confirmBox(t("memDelAllQ", memItems.length), t("deleteAllBtn"), true))) return;
  try { await apiJson({ op: "aimai-mem-delete", all: true }); memItems = []; } catch (err) { toast(t("memFail")); }
  paintMem(); paintMemCount();
};
function needSignIn() { $("signErr").hidden = true; $("signEmail").value = Auth.email() || $("signEmail").value; openModal("signModal"); }
$("signForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const b = $("signGo"); b.disabled = true; $("signErr").hidden = true;
  try {
    await Auth.grant("password", { email: $("signEmail").value.trim(), password: $("signPass").value });
    $("signPass").value = "";
    closeModal("signModal"); paintAccount(); toast(t("signedInToast")); syncList(); checkModel();
  } catch (err) {
    $("signErr").textContent = err.message === "bad-login" ? t("badLogin") : t("noConn");
    $("signErr").hidden = false;
  }
  b.disabled = false;
});

/* ---------- language: every UI string in one place ---------- */
function applyLang() {
  root.lang = LANG; root.dir = LANG === "he" ? "rtl" : "ltr";
  document.querySelectorAll("[data-i18n]").forEach((n) => { n.textContent = t(n.dataset.i18n); });
  document.querySelectorAll("[data-i18n-ph]").forEach((n) => { n.placeholder = t(n.dataset.i18nPh); });
  document.querySelectorAll("[data-i18n-aria]").forEach((n) => { const v = t(n.dataset.i18nAria); n.setAttribute("aria-label", v); if (n.tagName === "BUTTON") n.title = v; });
  document.querySelectorAll("#langSeg button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === LANG)));
  $("langSeg").setAttribute("aria-label", t("language")); $("themeSeg").setAttribute("aria-label", t("theme"));
  $("personaChips").innerHTML = t("personaChips").map(([label, p]) => `<button type="button" data-p="${esc(p)}">${esc(label)}</button>`).join("");
  $("kbdList").innerHTML = t("keys").map(([label, k, shift, bare]) => `<div class="srow"><span>${esc(label)}</span><kbd>${keyHtml(k, shift, bare)}</kbd></div>`).join("");
  $("kNew").textContent = keyLabel("O", true); $("kSearch").textContent = keyLabel("K");
  renderSugg();
}
function setLang(l) {
  if (l === LANG) return;
  LANG = l; try { localStorage.setItem("aimai-lang", l); } catch (e) {}
  applyLang(); paintAccount(); paintPop(); renderList(); renderThread(); closeMenus(); paintMemCount(); if (!$("memModal").hidden) paintMem(); paintTaskCount(); if (!$("taskModal").hidden) { paintTasks(); paintTaskForm(); }
}
document.querySelectorAll("#langSeg button").forEach((b) => { b.onclick = () => setLang(b.dataset.v); });

/* ---------- theme: dark by default; light; or the device's choice ---------- */
const lightMq = matchMedia("(prefers-color-scheme: light)");
const themePref = () => { try { return localStorage.getItem("aimai-theme") || "dark"; } catch (e) { return "dark"; } };
function applyTheme() {
  const pref = themePref(), th = pref === "system" ? (lightMq.matches ? "light" : "dark") : pref;
  root.dataset.theme = th;
  document.querySelector('meta[name="theme-color"]').content = th === "light" ? "#ffffff" : "#000000";
  document.querySelectorAll("#themeSeg button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === pref)));
}
document.querySelectorAll("#themeSeg button").forEach((b) => { b.onclick = () => { try { localStorage.setItem("aimai-theme", b.dataset.v); } catch (e) {} applyTheme(); }; });
lightMq.addEventListener?.("change", () => { if (themePref() === "system") applyTheme(); });
applyTheme();

/* ---------- keyboard ---------- */
/* ---------- dictation: mic → MediaRecorder → aimai-stt (Groq Whisper) → text at the cursor ---------- */
const DICT_LANGS = [["", null], ["he", "עברית"], ["en", "English"], ["ar", "العربية"], ["ru", "Русский"]];
const MAX_REC_S = 600;
const Dict = { rec: null, stream: null, chunks: [], t0: 0, raf: 0, ctx: null, an: null, cancel: false, levels: [], abort: null, lastPush: 0 };
const micOk = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && typeof MediaRecorder !== "undefined");
function recUi(on, busyNow) {
  const cb = $("cbox"), bar = $("recBar");
  cb.classList.toggle("rec", on); bar.hidden = !on; bar.classList.toggle("busy", !!busyNow);
  $("recT").textContent = busyNow ? t("transcribing") : "0:00";
  if (on) bar.focus({ preventScroll: true });   // Enter = done, Esc = cancel (no focus ring on a button)
}
async function startDict() {
  if (Dict.rec || Dict.abort) return;
  if (!micOk()) { toast(t("micNo")); return; }
  if (!Auth.read()) { needSignIn(); return; }
  closeMenus();
  const base = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: S.micId ? { ...base, deviceId: { exact: S.micId } } : base }); }
  catch (e) {
    if (S.micId && (e.name === "OverconstrainedError" || e.name === "NotFoundError")) { S.micId = ""; return startDict(); }   // that mic is gone: the default one
    toast(e.name === "NotAllowedError" || e.name === "SecurityError" ? t("micDenied") : t("micNo")); return;
  }
  const mime = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus", "audio/webm"].find((m) => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) || "";
  let rec;
  try { rec = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 48000 } : undefined); }
  catch (e) { stream.getTracks().forEach((x) => x.stop()); toast(t("micNo")); return; }
  Object.assign(Dict, { rec, stream, chunks: [], t0: performance.now(), cancel: false, levels: [], lastPush: 0 });
  rec.ondataavailable = (e) => { if (e.data && e.data.size) Dict.chunks.push(e.data); };
  rec.onstop = () => finishDict(rec.mimeType || mime || "audio/webm");
  rec.start(1000);
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    Dict.ctx = new AC(); Dict.ctx.resume && Dict.ctx.resume();
    Dict.an = Dict.ctx.createAnalyser(); Dict.an.fftSize = 1024;
    Dict.ctx.createMediaStreamSource(stream).connect(Dict.an);
  } catch (e) { Dict.ctx = Dict.an = null; }
  recUi(true);
  drawWave();
}
function drawWave() {
  const cv = $("recWave"); if (!Dict.rec) return;
  const dpr = devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
  if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const now = performance.now(), secs = (now - Dict.t0) / 1000;
  $("recT").textContent = `${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, "0")}`;
  if (secs >= MAX_REC_S) { toast(t("recLong")); stopDict(true); return; }
  if (now - Dict.lastPush > 70) {   // one bar every 70 ms: the loudness (RMS) of the last moment
    Dict.lastPush = now;
    let lv = 0;
    if (Dict.an) { const a = new Float32Array(Dict.an.fftSize); Dict.an.getFloatTimeDomainData(a); let q = 0; for (const x of a) q += x * x; lv = Math.min(1, Math.sqrt(q / a.length) * 5.5); }
    Dict.levels.push(lv); if (Dict.levels.length > 400) Dict.levels.shift();
  }
  const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  g.fillStyle = getComputedStyle(cv).color || "#888";
  const step = 5, bw = 2.5, n = Math.floor(w / step), rtl = root.dir === "rtl";
  for (let i = 0; i < n; i++) {   // newest bar at the end side, older ones flow toward the start; silence = a dotted line
    const lv = Dict.levels[Dict.levels.length - 1 - i]; const bh = lv === undefined ? 0 : Math.max(2, lv * (h - 4));
    const x = rtl ? i * step : w - (i + 1) * step;
    g.globalAlpha = lv === undefined ? .25 : .9;
    const hh = lv === undefined ? 2 : bh;
    g.beginPath(); g.roundRect ? g.roundRect(x, (h - hh) / 2, bw, hh, 1.25) : g.rect(x, (h - hh) / 2, bw, hh); g.fill();
  }
  Dict.raf = requestAnimationFrame(drawWave);
}
function stopDict(accept) {
  if (Dict.abort && !accept) { Dict.abort.abort(); return; }   // cancel while it is being written down
  const rec = Dict.rec; if (!rec) return;
  Dict.cancel = !accept;
  cancelAnimationFrame(Dict.raf);
  try { if (rec.state !== "inactive") rec.stop(); else finishDict(rec.mimeType); } catch (e) { finishDict(rec.mimeType); }
}
function releaseMic() {
  if (Dict.stream) Dict.stream.getTracks().forEach((x) => x.stop());
  if (Dict.ctx) Dict.ctx.close().catch(() => {});
  Object.assign(Dict, { rec: null, stream: null, ctx: null, an: null });
}
async function finishDict(mime) {
  const chunks = Dict.chunks, cancel = Dict.cancel, secs = (performance.now() - Dict.t0) / 1000;
  releaseMic(); Dict.chunks = [];
  if (cancel || !chunks.length || secs < 0.4) { recUi(false); if (!coarse.matches) input.focus(); return; }
  recUi(true, true);
  const blob = new Blob(chunks, { type: String(mime).split(";")[0] || "audio/webm" });
  Dict.abort = new AbortController();
  try {
    const b64 = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(",")[1] || ""); fr.onerror = rej; fr.readAsDataURL(blob); });
    const j = await apiJson({ op: "aimai-stt", audio: b64, mime: blob.type, lang: S.dictLang || "" }, Dict.abort.signal);
    const tx = String(j.text || "").trim();
    recUi(false);
    if (!tx) { toast(t("sttEmpty")); return; }
    insertDictated(tx);
    if (S.dictSend && !docsReading) { if (busy) queueFromInput(); else sendFromInput(); }
  } catch (e) {
    recUi(false);
    if (e.name === "AbortError") {} else if (e.code === 401) needSignIn(); else toast(e.code === 0 ? t("noConn") : t("sttBusy"));
  } finally { Dict.abort = null; }
}
/** Puts the words where the cursor was, with a space on each side when needed. */
function insertDictated(tx) {
  const v = input.value, a = input.selectionStart ?? v.length, b = input.selectionEnd ?? v.length;
  const pre = a > 0 && !/\s$/.test(v.slice(0, a)) ? " " : "", post = b < v.length && !/^\s/.test(v.slice(b)) ? " " : "";
  input.setRangeText(pre + tx + post, a, b, "end");
  autoGrow(); paintSend();
  if (!coarse.matches) input.focus();
}
$("micBtn").onclick = () => startDict();
$("recOk").onclick = () => stopDict(true);
$("recX").onclick = () => stopDict(false);
$("recBar").addEventListener("keydown", (e) => {
  if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); stopDict(false); }
  else if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); e.stopPropagation(); stopDict(true); }
});
async function micMenu(btn) {
  if (!$("cmenu").hidden && btn.getAttribute("aria-expanded") === "true") { closeMenus(); return; }
  closeMenus();
  let mics = [];
  try { mics = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "audioinput" && d.deviceId && d.deviceId !== "default" && d.deviceId !== "communications"); } catch (e) {}
  const ck = (on) => `<span class="mck">${on ? IC.check : ""}</span>`;
  const m = $("cmenu");
  m.innerHTML = `<div class="mh">${esc(t("dictLang"))}</div>` +
    DICT_LANGS.map(([code, name]) => `<button type="button" role="menuitemradio" aria-checked="${(S.dictLang || "") === code}" data-m="lang" data-v="${code}"><span class="mlab">${esc(name || t("dictAuto"))}</span>${ck((S.dictLang || "") === code)}</button>`).join("") +
    `<div class="msep"></div><div class="mh">${esc(t("dictMic"))}</div>` +
    `<button type="button" role="menuitemradio" data-m="mic" data-v=""><span class="mlab">${esc(t("micDefault"))}</span>${ck(!S.micId)}</button>` +
    mics.map((d, i) => `<button type="button" role="menuitemradio" data-m="mic" data-v="${esc(d.deviceId)}"><span class="mlab" dir="auto">${esc(d.label || t("micN", i + 1))}</span>${ck(S.micId === d.deviceId)}</button>`).join("") +
    `<div class="msep"></div><button type="button" role="menuitemcheckbox" aria-checked="${!!S.dictSend}" data-m="send"><span class="mlab">${esc(t("dictSend"))}</span>${ck(!!S.dictSend)}</button>`;
  m.hidden = false; btn.setAttribute("aria-expanded", "true");
  const r = btn.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight, rtl = root.dir === "rtl";
  m.style.top = Math.max(8, r.top - h - 6) + "px";   // the composer is at the bottom: open upward
  m.style.left = Math.max(8, Math.min(rtl ? r.left : r.right - w, innerWidth - w - 8)) + "px";
  pushLayer("menu", () => { m.hidden = true; btn.setAttribute("aria-expanded", "false"); });
  m.onclick = (e) => {
    const b = e.target.closest("[data-m]"); if (!b) return;
    if (b.dataset.m === "lang") S.dictLang = b.dataset.v;
    else if (b.dataset.m === "mic") S.micId = b.dataset.v;
    else S.dictSend = !S.dictSend;
    closeMenus();
  };
}
$("micDd").onclick = (e) => { e.stopPropagation(); micMenu($("micDd")); };
if (!micOk()) { $("micBtn").hidden = true; $("micDd").hidden = true; }

document.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
  if (mod && e.shiftKey && (e.code === "Space" || k === " ")) { e.preventDefault(); if (Dict.rec) stopDict(true); else startDict(); return; }
  if (mod && e.shiftKey && (k === "o" || e.code === "KeyO")) { e.preventDefault(); newChat(); return; }
  if (mod && e.shiftKey && (k === "s" || e.code === "KeyS")) { e.preventDefault(); toggleSide(); return; }
  if (mod && !e.shiftKey && (k === "k" || e.code === "KeyK")) {
    e.preventDefault(); closeMenus();
    if (narrow.matches) openDrawer(); else if (S.sideHidden) toggleSide(true);
    setTimeout(() => { $("searchIn").focus(); $("searchIn").select(); }, narrow.matches ? 320 : 30); return;
  }
  if (mod && (e.key === "," || e.code === "Comma")) { e.preventDefault(); openSettings(); return; }
  if (mod && (e.key === "/" || e.code === "Slash")) { e.preventDefault(); openSettings("kbdHead"); return; }
  if (e.key === "Escape" && e.shiftKey) { e.preventDefault(); input.focus(); return; }
  if (e.key === "Escape") {
    if (dlgClose) return;
    if (layers.length) { const top = layers[layers.length - 1]; if (top.name === "menu" || top.name === "pop") closeMenus(); else if (top.name === "drawer") closeDrawer(); else closeModal(top.name); return; }
    if (busy && busy.chat === cur) { stopNow(); return; }
    if (document.activeElement === $("searchIn")) { $("searchIn").blur(); input.focus(); return; }
  }
  if (e.key.length === 1 && !mod && !e.altKey && !coarse.matches && document.activeElement === document.body && !layers.length) input.focus();
});

/* ======================================================================================================
   start
   ====================================================================================================== */
(async function start() {
  applyLang();
  try { for (const c of await Store.all()) chats.set(c.id, c); } catch (e) { toast(t("noStorage")); }
  const h = (location.hash.match(/^#c=([A-Za-z0-9_-]+)/) || [])[1];
  if (h && chats.has(h)) cur = chats.get(h);
  paintSettings(); paintPop(); renderList(); renderThread(); toBottom();
  requestAnimationFrame(() => requestAnimationFrame(() => { root.classList.remove("boot"); const sp = $("splash"); sp.classList.add("gone"); setTimeout(() => sp.remove(), 600); }));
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
